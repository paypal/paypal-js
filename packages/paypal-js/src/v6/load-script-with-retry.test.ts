import { beforeEach, describe, expect, test, vi } from "vitest";

import {
  MAX_SCRIPT_LOAD_ERROR_RETRIES,
  RETRY_BASE_DELAY_MS,
  RETRY_MAX_DELAY_MS,
  SCRIPT_LOAD_TIMEOUT_MS,
} from "./constants";
import { loadScriptWithRetry } from "./load-script-with-retry";

const SCRIPT_URL = "https://www.sandbox.paypal.com/web-sdk/v6/core";
const SLOW_SCRIPT_LOAD_MS = 20_000;

function buildParams(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    url: new URL(SCRIPT_URL),
    namespace: "paypal",
    dataNamespace: undefined,
    dataSdkIntegrationSource: undefined,
    ...overrides,
  };
}

// Mirrors the (jitter-free) retry delay calculation in load-script-with-retry.ts,
// so tests can assert on an exact expected duration once Math.random is mocked to 0.
function expectedRetryDelayMs(retryCount: number): number {
  return Math.min(
    RETRY_BASE_DELAY_MS * 2 ** (retryCount - 1),
    RETRY_MAX_DELAY_MS,
  );
}

describe("loadScriptWithRetry()", () => {
  beforeEach(() => {
    document.head.innerHTML = "";
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  test("should resolve with the window namespace reference once the script loads", async () => {
    vi.spyOn(document.head, "appendChild").mockImplementation((node) => {
      vi.stubGlobal("paypal", { version: "6" });
      process.nextTick(() => node.dispatchEvent(new Event("load")));
      return node;
    });

    const result = await loadScriptWithRetry(buildParams());

    expect(result).toBe(window.paypal);
  });

  test("should continue waiting for a slow script until the 60-second timeout", async () => {
    vi.useFakeTimers();
    try {
      const appendChildSpy = vi
        .spyOn(document.head, "appendChild")
        .mockImplementation((node) => {
          setTimeout(() => {
            vi.stubGlobal("paypal", { version: "6" });
            node.dispatchEvent(new Event("load"));
          }, SLOW_SCRIPT_LOAD_MS);
          return node;
        });

      const loadPromise = loadScriptWithRetry(buildParams());
      await vi.advanceTimersByTimeAsync(SLOW_SCRIPT_LOAD_MS);

      await expect(loadPromise).resolves.toBe(window.paypal);
      expect(appendChildSpy).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  test("should reject when the window namespace is not available after the load event", async () => {
    vi.spyOn(document.head, "appendChild").mockImplementation((node) => {
      process.nextTick(() => node.dispatchEvent(new Event("load")));
      return node;
    });

    const error = await loadScriptWithRetry(buildParams()).catch((e) => e);
    expect(error).toBeInstanceOf(Error);
    expect(error.message).toBe(
      "The window.paypal global variable is not available",
    );
  });

  test("should reuse an existing pending script element instead of inserting a new one", async () => {
    document.head.innerHTML = `<script src="${SCRIPT_URL}" data-loading-state="pending"></script>`;
    const appendChildSpy = vi.spyOn(document.head, "appendChild");

    process.nextTick(() => {
      vi.stubGlobal("paypal", { version: "6" });
      document
        .querySelector('script[src*="/web-sdk/v6/core"]')!
        .dispatchEvent(new Event("load"));
    });

    const result = await loadScriptWithRetry(buildParams());

    expect(appendChildSpy).not.toHaveBeenCalled();
    expect(result).toBeDefined();
  });

  test("should not reuse a pending script that belongs to another namespace", async () => {
    document.head.innerHTML = `<script src="${SCRIPT_URL}" data-loading-state="pending"></script>`;
    const pendingScript = document.querySelector("script")!;
    const customNamespace = { version: "6" };
    const appendChildSpy = vi
      .spyOn(document.head, "appendChild")
      .mockImplementation((node) => {
        vi.stubGlobal("customNamespace", customNamespace);
        process.nextTick(() => node.dispatchEvent(new Event("load")));
        return node;
      });

    const result = await loadScriptWithRetry(
      buildParams({
        namespace: "customNamespace",
        dataNamespace: "customNamespace",
      }),
    );

    expect(appendChildSpy).toHaveBeenCalledTimes(1);
    const insertedScript = appendChildSpy.mock.calls[0][0] as HTMLScriptElement;
    expect(insertedScript.getAttribute("data-namespace")).toBe(
      "customNamespace",
    );
    expect(result).toBe(customNamespace);
    // the other namespace's script is left as it was
    expect(pendingScript.getAttribute("data-loading-state")).toBe("pending");
  });

  test.each([
    {
      description: 'without a data-namespace when called with "paypal"',
      scriptAttributes: "",
      dataNamespace: "paypal",
    },
    {
      description: 'with data-namespace="paypal" when called without one',
      scriptAttributes: ' data-namespace="paypal"',
      dataNamespace: undefined,
    },
  ])(
    "should reuse a pending script $description",
    async ({ scriptAttributes, dataNamespace }) => {
      document.head.innerHTML = `<script src="${SCRIPT_URL}"${scriptAttributes} data-loading-state="pending"></script>`;
      const appendChildSpy = vi.spyOn(document.head, "appendChild");

      process.nextTick(() => {
        vi.stubGlobal("paypal", { version: "6" });
        document
          .querySelector('script[src*="/web-sdk/v6/core"]')!
          .dispatchEvent(new Event("load"));
      });

      const result = await loadScriptWithRetry(buildParams({ dataNamespace }));

      expect(appendChildSpy).not.toHaveBeenCalled();
      expect(result).toBeDefined();
    },
  );

  test("should not reuse a pending script for another environment", async () => {
    document.head.innerHTML = `<script src="https://www.paypal.com/web-sdk/v6/core" data-loading-state="pending"></script>`;
    const appendChildSpy = vi
      .spyOn(document.head, "appendChild")
      .mockImplementation((node) => {
        vi.stubGlobal("paypal", { version: "6" });
        process.nextTick(() => node.dispatchEvent(new Event("load")));
        return node;
      });

    await loadScriptWithRetry(buildParams());

    expect(appendChildSpy).toHaveBeenCalledTimes(1);
    expect((appendChildSpy.mock.calls[0][0] as HTMLScriptElement).src).toBe(
      SCRIPT_URL,
    );
  });

  test("should append a cache-busting query param on retry attempts", async () => {
    const scriptElements: HTMLScriptElement[] = [];
    vi.spyOn(document.head, "appendChild").mockImplementation((node) => {
      if (node instanceof HTMLScriptElement) {
        scriptElements.push(node);
        if (scriptElements.length < 2) {
          process.nextTick(() => node.dispatchEvent(new Event("error")));
        } else {
          vi.stubGlobal("paypal", { version: "6" });
          process.nextTick(() => node.dispatchEvent(new Event("load")));
        }
      }
      return node;
    });

    await loadScriptWithRetry(buildParams());

    expect(scriptElements).toHaveLength(2);
    expect(scriptElements[0].src).toBe(SCRIPT_URL);
    expect(scriptElements[1].src).toBe(`${SCRIPT_URL}?paypal-sdk-retry=1`);
  });

  test("should remove the failed script element from the DOM before retrying", async () => {
    let attempts = 0;
    vi.spyOn(document.head, "appendChild").mockImplementation((node) => {
      attempts++;
      // actually attach the node so we can observe its removal on failure
      Element.prototype.appendChild.call(document.head, node);
      if (attempts < 2) {
        process.nextTick(() => node.dispatchEvent(new Event("error")));
      } else if (node instanceof HTMLScriptElement) {
        vi.stubGlobal("paypal", { version: "6" });
        process.nextTick(() => node.dispatchEvent(new Event("load")));
      }
      return node;
    });

    await loadScriptWithRetry(buildParams());

    // only the successful (second) script should remain in the document
    const remainingScripts = document.querySelectorAll(
      'script[src*="/web-sdk/v6/core"]',
    );
    expect(remainingScripts).toHaveLength(1);
    expect(remainingScripts[0].getAttribute("data-loading-state")).toBe(
      "resolved",
    );
  });

  test("should retry loading the script and resolve if a later attempt succeeds", async () => {
    let attempts = 0;
    vi.spyOn(document.head, "appendChild").mockImplementation((node) => {
      attempts++;
      if (attempts < 3) {
        process.nextTick(() => node.dispatchEvent(new Event("error")));
      } else if (node instanceof HTMLScriptElement) {
        vi.stubGlobal("paypal", { version: "6" });
        process.nextTick(() => node.dispatchEvent(new Event("load")));
      }
      return node;
    });

    const result = await loadScriptWithRetry(buildParams());

    expect(attempts).toBe(3);
    expect(result).toBeDefined();
  });

  test("should reject after exhausting all retries", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const appendChildSpy = vi
      .spyOn(document.head, "appendChild")
      .mockImplementation((node) => {
        process.nextTick(() => node.dispatchEvent(new Event("error")));
        return node;
      });

    const retryDelaysMs = Array.from(
      { length: MAX_SCRIPT_LOAD_ERROR_RETRIES },
      (_, index) => expectedRetryDelayMs(index + 1),
    );
    const totalDurationMs = retryDelaysMs.reduce(
      (sum, delay) => sum + delay,
      0,
    );

    vi.useFakeTimers();
    try {
      const loadPromise = loadScriptWithRetry(buildParams());
      const expectation = expect(loadPromise).rejects.toThrow(
        `The script "${SCRIPT_URL}" failed to load after ${
          MAX_SCRIPT_LOAD_ERROR_RETRIES + 1
        } attempt(s) totaling ${totalDurationMs}ms. Check the HTTP status code and response body in DevTools to learn more.`,
      );

      for (const delay of retryDelaysMs) {
        await vi.advanceTimersByTimeAsync(delay);
      }

      await expectation;
      // 1 initial attempt + MAX_SCRIPT_LOAD_ERROR_RETRIES retries
      expect(appendChildSpy).toHaveBeenCalledTimes(
        MAX_SCRIPT_LOAD_ERROR_RETRIES + 1,
      );
    } finally {
      vi.useRealTimers();
    }
  });

  test("should reject on timeout without creating a second script request", async () => {
    const appendChildSpy = vi
      .spyOn(document.head, "appendChild")
      .mockImplementation((node) => {
        // Actually attach the node so its post-timeout state can be asserted.
        Element.prototype.appendChild.call(document.head, node);
        return node;
      });

    vi.useFakeTimers();
    try {
      const loadPromise = loadScriptWithRetry(buildParams());
      const expectation = expect(loadPromise).rejects.toThrow(
        `The script "${SCRIPT_URL}" timed out after ${SCRIPT_LOAD_TIMEOUT_MS}ms on attempt 1, totaling ${SCRIPT_LOAD_TIMEOUT_MS}ms.`,
      );

      await vi.advanceTimersByTimeAsync(SCRIPT_LOAD_TIMEOUT_MS);
      await expectation;

      expect(appendChildSpy).toHaveBeenCalledTimes(1);
      expect(
        document
          .querySelector('script[src*="/web-sdk/v6/core"]')
          ?.getAttribute("data-loading-state"),
      ).toBe("pending");
    } finally {
      vi.useRealTimers();
    }
  });

  test("should resolve on timeout when the namespace is available without a load event", async () => {
    const appendChildSpy = vi
      .spyOn(document.head, "appendChild")
      .mockImplementation((node) => {
        Element.prototype.appendChild.call(document.head, node);
        return node;
      });

    vi.useFakeTimers();
    try {
      const loadPromise = loadScriptWithRetry(buildParams());

      await vi.advanceTimersByTimeAsync(SCRIPT_LOAD_TIMEOUT_MS - 1);
      vi.stubGlobal("paypal", { version: "6" });
      await vi.advanceTimersByTimeAsync(1);

      await expect(loadPromise).resolves.toBe(window.paypal);
      expect(appendChildSpy).toHaveBeenCalledTimes(1);
      expect(
        document
          .querySelector('script[src*="/web-sdk/v6/core"]')
          ?.getAttribute("data-loading-state"),
      ).toBe("resolved");
    } finally {
      vi.useRealTimers();
    }
  });

  test("should give an explicit-error retry its own timeout", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    let attempts = 0;
    vi.spyOn(document.head, "appendChild").mockImplementation((node) => {
      attempts++;
      if (attempts === 1) {
        setTimeout(
          () => node.dispatchEvent(new Event("error")),
          SCRIPT_LOAD_TIMEOUT_MS / 2,
        );
      }
      return node;
    });

    vi.useFakeTimers();
    try {
      const loadPromise = loadScriptWithRetry(buildParams());
      const expectedTotalDurationMs =
        SCRIPT_LOAD_TIMEOUT_MS / 2 +
        expectedRetryDelayMs(1) +
        SCRIPT_LOAD_TIMEOUT_MS;
      const expectation = expect(loadPromise).rejects.toThrow(
        `The script "${SCRIPT_URL}" timed out after ${SCRIPT_LOAD_TIMEOUT_MS}ms on attempt 2, totaling ${expectedTotalDurationMs}ms.`,
      );

      await vi.advanceTimersByTimeAsync(expectedTotalDurationMs);
      await expectation;

      expect(attempts).toBe(2);
    } finally {
      vi.useRealTimers();
    }
  });

  test("should reuse a timed-out script if the caller tries again while its request is pending", async () => {
    let scriptElement: HTMLScriptElement | undefined;
    const appendChildSpy = vi
      .spyOn(document.head, "appendChild")
      .mockImplementation((node) => {
        if (node instanceof HTMLScriptElement) {
          scriptElement = node;
        }
        Element.prototype.appendChild.call(document.head, node);
        return node;
      });

    vi.useFakeTimers();
    try {
      const firstLoad = loadScriptWithRetry(buildParams());
      const firstExpectation = expect(firstLoad).rejects.toThrow(
        `timed out after ${SCRIPT_LOAD_TIMEOUT_MS}ms`,
      );

      await vi.advanceTimersByTimeAsync(SCRIPT_LOAD_TIMEOUT_MS);
      await firstExpectation;

      const secondLoad = loadScriptWithRetry(buildParams());
      expect(appendChildSpy).toHaveBeenCalledTimes(1);

      vi.stubGlobal("paypal", { version: "6" });
      scriptElement!.dispatchEvent(new Event("load"));

      await expect(secondLoad).resolves.toBe(window.paypal);
      expect(scriptElement?.getAttribute("data-loading-state")).toBe(
        "resolved",
      );
    } finally {
      vi.useRealTimers();
    }
  });

  test("should share one late-result observer across repeated timeouts", async () => {
    let scriptElement: HTMLScriptElement | undefined;
    vi.spyOn(document.head, "appendChild").mockImplementation((node) => {
      if (node instanceof HTMLScriptElement) {
        scriptElement = node;
      }
      Element.prototype.appendChild.call(document.head, node);
      return node;
    });
    const addEventListenerSpy = vi.spyOn(
      HTMLScriptElement.prototype,
      "addEventListener",
    );

    vi.useFakeTimers();
    try {
      const firstExpectation = expect(
        loadScriptWithRetry(buildParams()),
      ).rejects.toThrow(`timed out after ${SCRIPT_LOAD_TIMEOUT_MS}ms`);
      await vi.advanceTimersByTimeAsync(SCRIPT_LOAD_TIMEOUT_MS);
      await firstExpectation;

      const secondExpectation = expect(
        loadScriptWithRetry(buildParams()),
      ).rejects.toThrow(`timed out after ${SCRIPT_LOAD_TIMEOUT_MS}ms`);
      await vi.advanceTimersByTimeAsync(SCRIPT_LOAD_TIMEOUT_MS);
      await secondExpectation;

      // Initial load listeners + one shared late observer + second-call
      // listeners. A second late observer would increase each count to four.
      expect(
        addEventListenerSpy.mock.calls.filter(([type]) => type === "load"),
      ).toHaveLength(3);
      expect(
        addEventListenerSpy.mock.calls.filter(([type]) => type === "error"),
      ).toHaveLength(3);

      scriptElement!.dispatchEvent(new Event("error"));
      expect(scriptElement!.isConnected).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  test("should resolve with the window namespace instead of retrying if it becomes available before the retry fires", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const appendChildSpy = vi
      .spyOn(document.head, "appendChild")
      .mockImplementation((node) => {
        process.nextTick(() => node.dispatchEvent(new Event("error")));
        return node;
      });

    vi.useFakeTimers();
    try {
      const loadPromise = loadScriptWithRetry(buildParams());

      // the first attempt errors, scheduling a retry; before that retry
      // fires, something else (e.g. a concurrent load) sets the namespace
      await vi.advanceTimersByTimeAsync(0);
      vi.stubGlobal("paypal", { version: "6" });

      await vi.advanceTimersByTimeAsync(expectedRetryDelayMs(1));

      const result = await loadPromise;
      expect(result).toBe(window.paypal);
      expect(appendChildSpy).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  test("should retry instead of resolving with a non-v6 namespace already on window", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    // e.g. a v5 SDK left on window.paypal by an earlier page
    vi.stubGlobal("paypal", { version: "5.0.500" });
    let attempts = 0;
    const appendChildSpy = vi
      .spyOn(document.head, "appendChild")
      .mockImplementation((node) => {
        attempts++;
        if (attempts === 1) {
          process.nextTick(() => node.dispatchEvent(new Event("error")));
        } else {
          vi.stubGlobal("paypal", { version: "6.1.0" });
          process.nextTick(() => node.dispatchEvent(new Event("load")));
        }
        return node;
      });

    vi.useFakeTimers();
    try {
      const loadPromise = loadScriptWithRetry(buildParams());

      await vi.advanceTimersByTimeAsync(expectedRetryDelayMs(1));

      const result = await loadPromise;
      expect(result.version).toBe("6.1.0");
      expect(appendChildSpy).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  test("should not resolve on timeout with a non-v6 namespace already on window", async () => {
    vi.stubGlobal("paypal", { version: "5.0.500" });
    vi.spyOn(document.head, "appendChild").mockImplementation((node) => node);

    vi.useFakeTimers();
    try {
      const loadPromise = loadScriptWithRetry(buildParams());
      const expectation = expect(loadPromise).rejects.toThrow(
        `timed out after ${SCRIPT_LOAD_TIMEOUT_MS}ms`,
      );

      await vi.advanceTimersByTimeAsync(SCRIPT_LOAD_TIMEOUT_MS);
      await expectation;
    } finally {
      vi.useRealTimers();
    }
  });

  test("should remove a timed-out script after its request eventually errors", async () => {
    let scriptElement: HTMLScriptElement | undefined;
    const appendChildSpy = vi
      .spyOn(document.head, "appendChild")
      .mockImplementation((node) => {
        if (node instanceof HTMLScriptElement) {
          scriptElement = node;
        }
        Element.prototype.appendChild.call(document.head, node);
        return node;
      });

    vi.useFakeTimers();
    try {
      const loadPromise = loadScriptWithRetry(buildParams());
      const expectation = expect(loadPromise).rejects.toThrow(
        `timed out after ${SCRIPT_LOAD_TIMEOUT_MS}ms`,
      );

      await vi.advanceTimersByTimeAsync(SCRIPT_LOAD_TIMEOUT_MS);
      await expectation;

      scriptElement!.dispatchEvent(new Event("error"));

      expect(appendChildSpy).toHaveBeenCalledTimes(1);
      expect(scriptElement!.isConnected).toBe(false);
      expect(scriptElement?.getAttribute("data-loading-state")).toBe(
        "rejected",
      );
    } finally {
      vi.useRealTimers();
    }
  });
});
