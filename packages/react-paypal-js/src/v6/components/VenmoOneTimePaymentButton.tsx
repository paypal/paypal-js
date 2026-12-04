import React, { useEffect, type JSX } from "react";

import { useVenmoOneTimePaymentSession } from "../hooks/useVenmoOneTimePaymentSession";
import { usePayPal } from "../hooks/usePayPal";

import type { ButtonProps } from "../types";
import type { UseVenmoOneTimePaymentSessionProps } from "../hooks/useVenmoOneTimePaymentSession";

type VenmoOneTimePaymentButtonProps = UseVenmoOneTimePaymentSessionProps &
  ButtonProps & {
    autoRedirect?: never;
  };

/**
 * `VenmoOneTimePaymentButton` is a button that provides a standard Venmo payment flow.
 *
 * `VenmoOneTimePaymentButtonProps` combines the arguments for {@link UseVenmoOneTimePaymentSessionProps}
 * and {@link ButtonProps}.
 *
 * `presentationMode` is optional and defaults to `"auto"`.
 *
 * @example
 * <VenmoOneTimePaymentButton
 *   onApprove={() => {
 *      // ... on approve logic
 *   }}
 *   orderId="your-order-id"
 * />
 */
export const VenmoOneTimePaymentButton = ({
  type = "pay",
  disabled = false,
  ...hookProps
}: VenmoOneTimePaymentButtonProps): JSX.Element | null => {
  const { error, isPending, handleClick } =
    useVenmoOneTimePaymentSession(hookProps);
  const { isHydrated } = usePayPal();

  useEffect(() => {
    if (error) {
      console.error(error);
    }
  }, [error]);

  return isHydrated ? (
    <venmo-button
      onClick={handleClick}
      type={type}
      disabled={disabled || isPending || error !== null ? true : undefined}
    ></venmo-button>
  ) : (
    <div />
  );
};
