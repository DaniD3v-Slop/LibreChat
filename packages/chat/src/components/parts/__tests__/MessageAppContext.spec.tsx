/**
 * @jest-environment jsdom
 */
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';

jest.mock('@librechat/client', () => ({
  ...jest.requireActual('@librechat/client'),
  useLocalize: () => (key: string, values?: Record<number, string>) =>
    values?.[0] != null ? `${key}:${values[0]}` : key,
}));

import MessageAppContext from '../MessageAppContext';

describe('MessageAppContext', () => {
  it('renders nothing without App context', () => {
    const { container } = render(<MessageAppContext />);
    expect(container.firstChild).toBeNull();
    render(<MessageAppContext appContext={[]} />);
    expect(screen.queryByTestId('message-app-context')).toBeNull();
  });

  it('lists the servers collapsed and reveals the text on expand', () => {
    render(
      <MessageAppContext
        appContext={[
          { serverName: 'files', text: 'a.txt' },
          { serverName: 'maps', text: 'zoom 4' },
        ]}
      />,
    );
    const trigger = screen.getByRole('button', { name: /com_ui_mcp_app_context: files, maps/ });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('zoom 4')).toBeNull();

    fireEvent.click(trigger);

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('region', { name: 'maps' })).toHaveTextContent(
      'com_ui_mcp_app_context_from:mapszoom 4',
    );
  });
});
