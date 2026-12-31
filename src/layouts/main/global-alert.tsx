import { Alert } from '@koyeb/design-system';
import { useMutation } from '@tanstack/react-query';

import { apiMutation, useOrganization, useSubscriptionQuery } from 'src/api';
import { createTranslate } from 'src/intl/translate';

const T = createTranslate('layouts.main');

export function GlobalAlert() {
  const organization = useOrganization();
  const subscriptionQuery = useSubscriptionQuery(organization?.latestSubscriptionId);

  if (organization?.statusMessage === 'REVIEWING_ACCOUNT') {
    return <AccountUnderReviewAlert />;
  }

  if (subscriptionQuery.data?.hasPaymentFailure) {
    return <PaymentFailureAlert />;
  }

  if (subscriptionQuery.data?.hasPendingUpdate) {
    return <PendingUpdateAlert />;
  }

  return null;
}

function AccountUnderReviewAlert() {
  return <Alert className="mb-4" variant="warning" description={<T id="accountUnderReview" />} />;
}

function PaymentFailureAlert() {
  return (
    <Alert
      className="mb-4"
      variant="warning"
      description={
        <T id="paymentFailure" values={{ stripe: (children) => <StripePortal>{children}</StripePortal> }} />
      }
    />
  );
}

function PendingUpdateAlert() {
  return (
    <Alert
      className="mb-4"
      variant="warning"
      description={
        <T
          id="subscriptionHasPendingUpdate"
          values={{ stripe: (children) => <StripePortal>{children}</StripePortal> }}
        />
      }
    />
  );
}

function StripePortal({ children }: { children: React.ReactNode }) {
  const mutation = useMutation({
    ...apiMutation('get /v1/billing/manage', {}),
    onSuccess({ url }) {
      window.open(url, '_blank');
    },
  });

  return (
    <button type="button" onClick={() => mutation.mutate()} className="rounded-sm font-semibold focusable">
      {children}
    </button>
  );
}
