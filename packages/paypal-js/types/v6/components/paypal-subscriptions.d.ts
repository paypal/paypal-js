import {
  OnShippingAddressChangeData,
  OnShippingOptionsChangeData,
} from "./paypal-payments";
import {
  PresentationModeOptionsForAuto,
  PresentationModeOptionsForModal,
  PresentationModeOptionsForPopup,
  PresentationModeOptionsForPaymentHandler,
  BasePaymentSessionOptions,
  BasePaymentSession,
} from "./base-component";
import { FundingSource } from "./constants";

export type OnApproveDataSubscriptions = {
  fundingSource: FundingSource;
  subscriptionId: string;
  payerId?: string;
};

export type PayPalSubscriptionSessionOptions = Omit<
  BasePaymentSessionOptions,
  "onApprove"
> & {
  onApprove?: (data: OnApproveDataSubscriptions) => Promise<void>;
  onShippingAddressChange?: (
    data: OnShippingAddressChangeData,
  ) => Promise<void>;
  onShippingOptionsChange?: (
    data: OnShippingOptionsChangeData,
  ) => Promise<void>;
};

export type PayPalSubscriptionPaymentSession = Omit<
  BasePaymentSession,
  "start"
> & {
  start: (
    /** Defaults to `{ presentationMode: "auto" }` when omitted. */
    presentationModeOptions?: PayPalSubscriptionPresentationModeOptions,
    subscriptionsOptionsPromise?: Promise<{ subscriptionId: string }>,
  ) => Promise<void | { redirectURL?: string }>;
  hasReturned?: () => boolean;
  resume?: () => Promise<void>;
};

export interface PayPalSubscriptionsInstance {
  createPayPalSubscriptionPaymentSession: (
    subscriptionSessionOptions: PayPalSubscriptionSessionOptions,
  ) => PayPalSubscriptionPaymentSession;
}

export type PayPalSubscriptionPresentationModeOptions =
  | PresentationModeOptionsForAuto
  | PresentationModeOptionsForPopup
  | PresentationModeOptionsForModal
  | PresentationModeOptionsForPaymentHandler;
