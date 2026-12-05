import { memo } from 'react';
import { Blocks, ChevronDown } from 'lucide-react';
import {
  Collapsible,
  useLocalize,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@librechat/client';
import type { ReactNode, NamedExoticComponent } from 'react';
import type { TAppContext } from 'librechat-data-provider';

/**
 * Shows the MCP App context a user turn carried to the model, collapsed by default. Takes only
 * the scalar `appContext` array so memo comparisons on parent wrappers stay shallow.
 */
function MessageAppContext({ appContext }: { appContext?: TAppContext[] }): ReactNode {
  const localize = useLocalize();

  if (!appContext || appContext.length === 0) {
    return null;
  }

  return (
    <div
      className="border-border-chrome bg-surface-secondary text-text-secondary w-full rounded-2xl border px-2.5 py-1.5 text-sm"
      data-testid="message-app-context"
    >
      <Collapsible>
        <CollapsibleTrigger
          appearance="disclosure"
          className="group flex w-full items-center text-start"
        >
          <span className="text-text-tertiary me-1.5 shrink-0" aria-hidden="true">
            <Blocks className="h-3.5 w-3.5" />
          </span>
          <span className="min-w-0 flex-1 truncate">
            {localize('com_ui_mcp_app_context')}
            {': '}
            {appContext.map((entry) => entry.serverName).join(', ')}
          </span>
          <ChevronDown
            aria-hidden="true"
            className="text-text-tertiary ms-1.5 size-3.5 shrink-0 transition-transform duration-300 ease-out group-data-[state=open]:rotate-180 motion-reduce:transition-none"
          />
        </CollapsibleTrigger>
        <CollapsibleContent motion="height" className="overflow-hidden">
          <div className="flex flex-col gap-2 pt-1.5">
            {appContext.map((entry) => (
              <section key={entry.serverName} aria-label={entry.serverName}>
                <p className="text-text-tertiary text-xs">
                  {localize('com_ui_mcp_app_context_from', { 0: entry.serverName })}
                </p>
                <p className="break-words whitespace-pre-wrap">{entry.text}</p>
              </section>
            ))}
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}

const MemoizedMessageAppContext: NamedExoticComponent<{ appContext?: TAppContext[] }> =
  memo(MessageAppContext);

export default MemoizedMessageAppContext;
