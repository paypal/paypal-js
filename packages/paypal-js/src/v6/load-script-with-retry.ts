import type { PayPalV6Namespace } from "../../types/v6/index";
import {
  DATA_ATTRIBUTE_LOADING_STATE,
  DEFAULT_NAMESPACE,
  MAX_SCRIPT_LOAD_ERROR_RETRIES,
  RETRY_BASE_DELAY_MS,
  RETRY_MAX_DELAY_MS,
  SCRIPT_LOADING_STATE,
  SCRIPT_LOAD_TIMEOUT_MS,
} from "./constants";
import { createScriptElement, getPayPalWindowNamespace } from "./dom";

function getRetryDelayMs(retryCount: number): number {
  const exponential = Math.min(
    RETRY_BASE_DELAY_MS * 2 ** (retryCount - 1),
    RETRY_MAX_DELAY_MS,
  );
  return exponential + Math.random() * exponential * 0.5;
}

function withCacheBustingParam(url: URL, attempt: number): URL {
  const retryUrl = new URL(url.toString());
  retryUrl.searchParams.set("paypal-sdk-retry", String(attempt));
  return retryUrl;
}

const observedTimedOutScripts = new WeakSet<HTMLScriptElement>();

function observeTimedOutScriptOutcome(
  scriptElement: HTMLScriptElement,
  namespace: string,
) {
  if (observedTimedOutScripts.has(scriptElement)) {
    return;
  }
  observedTimedOutScripts.add(scriptElement);

  const cleanup = () => {
    observedTimedOutScripts.delete(scriptElement);
    scriptElement.removeEventListener("load", handleLateLoad);
    scriptElement.removeEventListener("error", handleLateError);
  };

  const handleLateLoad = () => {
    cleanup();
    const paypalWindowReference = getPayPalWindowNamespace(namespace);
    scriptElement.setAttribute(
      DATA_ATTRIBUTE_LOADING_STATE,
      paypalWindowReference
        ? SCRIPT_LOADING_STATE.RESOLVED
        : SCRIPT_LOADING_STATE.REJECTED,
    );
  };

  const handleLateError = () => {
    cleanup();
    scriptElement.setAttribute(
      DATA_ATTRIBUTE_LOADING_STATE,
      SCRIPT_LOADING_STATE.REJECTED,
    );
    scriptElement.remove();
  };

  scriptElement.addEventListener("load", handleLateLoad);
  scriptElement.addEventListener("error", handleLateError);
}

// A pending script is only reusable when it requests the same SDK (same
// origin and path, so production and sandbox are not mixed) for the same
// namespace. Each data-namespace is meant to load in isolation, and a script
// for another namespace would never set window[namespace] for this call.
// An omitted data-namespace means DEFAULT_NAMESPACE, the same default
// loadCoreSdkScript uses, so the two are treated as the same namespace.
function findPendingScript(
  url: URL,
  dataNamespace: string | undefined,
): HTMLScriptElement | null {
  const pendingScripts = document.querySelectorAll<HTMLScriptElement>(
    `script[${DATA_ATTRIBUTE_LOADING_STATE}="${SCRIPT_LOADING_STATE.PENDING}"]`,
  );

  for (const script of Array.from(pendingScripts)) {
    let scriptUrl: URL;
    try {
      scriptUrl = new URL(script.src);
    } catch {
      continue;
    }

    if (
      scriptUrl.origin === url.origin &&
      scriptUrl.pathname === url.pathname &&
      (script.getAttribute("data-namespace") ?? DEFAULT_NAMESPACE) ===
        (dataNamespace ?? DEFAULT_NAMESPACE)
    ) {
      return script;
    }
  }

  return null;
}

export function loadScriptWithRetry({
  url,
  namespace,
  dataNamespace,
  dataSdkIntegrationSource,
  attempt = 0,
  startTime = Date.now(),
}: {
  url: URL;
  namespace: string;
  dataNamespace: string | undefined;
  dataSdkIntegrationSource: string | undefined;
  attempt?: number;
  startTime?: number;
}): Promise<PayPalV6Namespace> {
  const isRetry = attempt > 0;
  const scriptUrl = isRetry ? withCacheBustingParam(url, attempt) : url;

  const scriptElement =
    (!isRetry && findPendingScript(url, dataNamespace)) ||
    createScriptElement({
      url: scriptUrl.toString(),
      attributes: {
        "data-namespace": dataNamespace,
        "data-sdk-integration-source": dataSdkIntegrationSource,
        [DATA_ATTRIBUTE_LOADING_STATE]: SCRIPT_LOADING_STATE.PENDING,
      },
    });

  return new Promise<PayPalV6Namespace>((resolve, reject) => {
    let settled = false;

    const cleanup = () => {
      clearTimeout(timeoutId);
      scriptElement.removeEventListener("load", handleLoad);
      scriptElement.removeEventListener("error", handleError);
    };

    const handleLoad = () => {
      if (settled) {
        return;
      }
      settled = true;
      cleanup();

      const paypalWindowReference = getPayPalWindowNamespace(namespace);

      if (!paypalWindowReference) {
        scriptElement.setAttribute(
          DATA_ATTRIBUTE_LOADING_STATE,
          SCRIPT_LOADING_STATE.REJECTED,
        );

        return reject(
          new Error(
            `The window.${namespace} global variable is not available`,
          ),
        );
      }
      scriptElement.setAttribute(
        DATA_ATTRIBUTE_LOADING_STATE,
        SCRIPT_LOADING_STATE.RESOLVED,
      );
      return resolve(paypalWindowReference);
    };

    const retry = () => {
      setTimeout(
        () => {
          // Another script tag (e.g. one already in the DOM before this
          // attempt started) may have finished loading the namespace in the
          // meantime, so avoid inserting a redundant script element.
          const paypalWindowReference = getPayPalWindowNamespace(namespace);
          if (paypalWindowReference) {
            resolve(paypalWindowReference);
            return;
          }

          resolve(
            loadScriptWithRetry({
              url,
              namespace,
              dataNamespace,
              dataSdkIntegrationSource,
              attempt: attempt + 1,
              startTime,
            }),
          );
        },
        getRetryDelayMs(attempt + 1),
      );
    };

    const failScript = () => {
      scriptElement.setAttribute(
        DATA_ATTRIBUTE_LOADING_STATE,
        SCRIPT_LOADING_STATE.REJECTED,
      );
      scriptElement.remove();
    };

    const handleTimeout = () => {
      if (settled) {
        return;
      }

      // Treat it as a successful load if the script executed but its load
      // event was not observed before the timeout fired.
      if (getPayPalWindowNamespace(namespace)) {
        handleLoad();
        return;
      }

      settled = true;
      cleanup();

      // Removing a <script> does not cancel its request. Keep the element and
      // one shared observer so a manual follow-up call reuses the same request,
      // while its eventual error still allows a future clean retry.
      observeTimedOutScriptOutcome(scriptElement, namespace);

      return reject(
        new Error(
          `The script "${url.toString()}" timed out after ${SCRIPT_LOAD_TIMEOUT_MS}ms on attempt ${
            attempt + 1
          }, totaling ${Date.now() - startTime}ms.`,
        ),
      );
    };

    const handleError = () => {
      if (settled) {
        return;
      }
      settled = true;
      cleanup();
      failScript();

      if (attempt < MAX_SCRIPT_LOAD_ERROR_RETRIES) {
        retry();
        return;
      }

      return reject(
        new Error(
          `The script "${url.toString()}" failed to load after ${
            attempt + 1
          } attempt(s) totaling ${
            Date.now() - startTime
          }ms. Check the HTTP status code and response body in DevTools to learn more.`,
        ),
      );
    };

    const timeoutId = setTimeout(handleTimeout, SCRIPT_LOAD_TIMEOUT_MS);

    scriptElement.addEventListener("load", handleLoad);
    scriptElement.addEventListener("error", handleError);
  });
}
