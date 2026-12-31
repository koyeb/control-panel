import { DocumentTitle } from 'src/components/document-title';
import { ExternalLink } from 'src/components/link';
import { createTranslate } from 'src/intl/translate';
import { SecondaryLayout } from 'src/layouts/secondary/secondary-layout';

const T = createTranslate('modules.account.accountLocked');

export function AccountLocked() {
  return (
    <SecondaryLayout className="mx-auto col max-w-xl gap-4 text-center">
      <DocumentTitle />

      <div className="typo-heading">
        <T id="title" />
      </div>

      <div className="text-xs font-medium text-dim">
        <T
          id="line1"
          values={{
            terms: (children) => (
              <ExternalLink openInNewTab href="https://www.koyeb.com/docs/legal/terms" className="text-link">
                {children}
              </ExternalLink>
            ),
          }}
        />
      </div>

      <div className="text-dim">
        <T id="line2" />
      </div>
    </SecondaryLayout>
  );
}
