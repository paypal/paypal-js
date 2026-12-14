import React from "react";
import { render, waitFor } from "@testing-library/react";
import { mock } from "jest-mock-extended";
import { loadScript } from "@paypal/paypal-js/sdk-v5";
import { ErrorBoundary } from "react-error-boundary";

import { PayPalMessages } from "..";
import { PayPalScriptProvider } from "../components/PayPalScriptProvider";

import type { ReactNode } from "react";
import type { PayPalNamespace } from "@paypal/paypal-js/sdk-v5";

jest.mock("@paypal/paypal-js/sdk-v5", () => ({
  loadScript: jest.fn(),
}));
const mockPayPalNamespace = mock<PayPalNamespace>();
const onError = jest.fn();
const wrapper = ({ children }: { children: ReactNode }) => (
  <ErrorBoundary fallback={<div>Error</div>} onError={onError}>
    {children}
  </ErrorBoundary>
);

describe("<PayPalMessages />", () => {
  beforeEach(() => {
    window.paypal = mockPayPalNamespace;
    (loadScript as jest.Mock).mockResolvedValue(mockPayPalNamespace);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  test("should render PayPalMessages with props", async () => {
    const style = {
      color: "blue",
    };
    window.paypal = {
      Messages: jest.fn(() => ({
        render: jest.fn().mockResolvedValue({}),
      })),
      version: "",
    };

    render(
      <PayPalScriptProvider
        options={{ clientId: "test", components: "messages" }}
      >
        <PayPalMessages style={style} className="customClass" />
      </PayPalScriptProvider>,
    );

    await waitFor(() =>
      expect(window.paypal?.Messages).toHaveBeenCalledWith({ style }),
    );
  });

  test("should use className prop and add to div container", async () => {
    window.paypal = {
      Messages: jest.fn(() => ({
        render: jest.fn().mockResolvedValue({}),
      })),
      version: "",
    };

    const { container } = render(
      <PayPalScriptProvider
        options={{ clientId: "test", components: "messages" }}
      >
        <PayPalMessages className="custom-class-name" />
      </PayPalScriptProvider>,
    );

    await waitFor(() =>
      expect(container.querySelector("div.custom-class-name")).not.toBeNull(),
    );
  });

  test("should throw an error when namespace is undefined", async () => {
    const spyConsoleError = jest.spyOn(console, "error").mockImplementation();
    window.paypal = undefined;

    render(
      <PayPalScriptProvider options={{ clientId: "test" }}>
        <PayPalMessages />
      </PayPalScriptProvider>,
      { wrapper },
    );

    await waitFor(() => expect(onError).toHaveBeenCalled());
    expect(onError.mock.calls[0][0].message).toMatchSnapshot();
    spyConsoleError.mockRestore();
  });

  test("should throw an error when the 'messages' function is not available in the namespace", async () => {
    const spyConsoleError = jest.spyOn(console, "error").mockImplementation();
    window.paypal = {
      Messages: undefined,
      version: "",
    };

    render(
      <PayPalScriptProvider
        options={{
          clientId: "test",
          components: "messages",
        }}
      >
        <PayPalMessages />
      </PayPalScriptProvider>,
      { wrapper },
    );

    await waitFor(() => expect(onError).toHaveBeenCalled());
    expect(onError.mock.calls[0][0].message).toMatchSnapshot();
    spyConsoleError.mockRestore();
  });

  test("should throw an error when the render process fails and ignore error if the container is no longer in the DOM", async () => {
    const spyConsoleError = jest.spyOn(console, "error").mockImplementation();
    const mockRender = jest.fn().mockRejectedValue(new Error("Fail to render"));
    window.paypal = {
      Messages() {
        return { render: mockRender };
      },
      version: "",
    };

    render(
      <PayPalScriptProvider
        options={{
          clientId: "test",
          components: "messages",
        }}
      >
        <PayPalMessages />
      </PayPalScriptProvider>,
      { wrapper },
    );

    await waitFor(() => expect(mockRender).toBeCalled());
    spyConsoleError.mockRestore();
  });

  test("should throw an error when the render process fails and the container is in the DOM", async () => {
    const spyConsoleError = jest.spyOn(console, "error").mockImplementation();
    const mockRender = jest.fn((element) => {
      // Add a children component to avoid ignoring error
      const markElement = document.createElement("div");

      markElement.setAttribute("id", "children-div");
      element.append(markElement);
      return Promise.reject();
    });
    window.paypal = {
      Messages() {
        return { render: mockRender };
      },
      version: "",
    };

    render(
      <PayPalScriptProvider
        options={{
          clientId: "test",
          components: "messages",
        }}
      >
        <PayPalMessages />
      </PayPalScriptProvider>,
      { wrapper },
    );

    await waitFor(() => expect(onError).toHaveBeenCalled());
    expect(onError.mock.calls[0][0].message).toMatchSnapshot();
    spyConsoleError.mockRestore();
  });

  describe("prototype pollution hardening", () => {
    afterEach(() => {
      delete (Object.prototype as Record<string, unknown>).dataNamespace;
    });

    test("resolves window.paypal instead of a prototype-polluted namespace when dataNamespace is omitted", async () => {
      (Object.prototype as Record<string, unknown>).dataNamespace = "evilNs";
      const messagesMock = jest.fn(() => ({
        render: jest.fn().mockResolvedValue({}),
      }));
      window.paypal = {
        Messages: messagesMock,
        version: "",
      };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window as any).evilNs = { Messages: jest.fn() };

      render(
        <PayPalScriptProvider
          options={{ clientId: "test", components: "messages" }}
        >
          <PayPalMessages />
        </PayPalScriptProvider>,
      );

      await waitFor(() => expect(messagesMock).toHaveBeenCalled());
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      expect((window as any).evilNs.Messages).not.toHaveBeenCalled();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      delete (window as any).evilNs;
    });
  });
});
