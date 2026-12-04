import type { FormattedMessageWithContent } from '~/agents/client';
import {
  formatAppContext,
  prependAppContext,
  normalizeAppContext,
  APP_CONTEXT_MAX_COUNT,
  mergeAppContextForCount,
} from './context';

describe('normalizeAppContext', () => {
  it('returns null when nothing usable was sent', () => {
    expect(normalizeAppContext(undefined)).toBeNull();
    expect(normalizeAppContext('text')).toBeNull();
    expect(normalizeAppContext([])).toBeNull();
    expect(
      normalizeAppContext([null, 42, { serverName: 'a' }, { serverName: ' ', text: 'x' }]),
    ).toBeNull();
  });

  it('trims entries and keeps the last one per server', () => {
    expect(
      normalizeAppContext([
        { serverName: ' maps ', text: ' first ' },
        { serverName: 'files', text: 'listing' },
        { serverName: 'maps', text: 'second' },
      ]),
    ).toEqual([
      { serverName: 'files', text: 'listing' },
      { serverName: 'maps', text: 'second' },
    ]);
  });

  it('drops entries over the character cap instead of truncating them', () => {
    expect(
      normalizeAppContext(
        [
          { serverName: 'a', text: '12345' },
          { serverName: 'b', text: '123456' },
        ],
        5,
      ),
    ).toEqual([{ serverName: 'a', text: '12345' }]);
  });

  it('keeps the most recent servers up to the count cap', () => {
    const raw = Array.from({ length: APP_CONTEXT_MAX_COUNT + 2 }, (_, index) => ({
      serverName: `s${index}`,
      text: `t${index}`,
    }));

    const result = normalizeAppContext(raw);

    expect(result).toHaveLength(APP_CONTEXT_MAX_COUNT);
    expect(result?.[0].serverName).toBe('s2');
  });
});

describe('formatAppContext', () => {
  it('labels each block with an escaped server name', () => {
    expect(
      formatAppContext([
        { serverName: 'a"<b&', text: 'one' },
        { serverName: 'c', text: 'two' },
      ]),
    ).toBe(
      '<mcp_app_context server="a&quot;&lt;b&amp;">\none\n</mcp_app_context>\n' +
        '<mcp_app_context server="c">\ntwo\n</mcp_app_context>',
    );
  });
});

describe('prependAppContext', () => {
  const block = '<mcp_app_context server="maps">\nzoom 4\n</mcp_app_context>';

  it('prepends to string content', () => {
    const message = { role: 'user', content: 'hi' } as FormattedMessageWithContent;
    prependAppContext(message, [{ serverName: 'maps', text: 'zoom 4' }]);
    expect(message.content).toBe(`${block}\n\nhi`);
  });

  it('prepends to the first text part', () => {
    const message = {
      role: 'user',
      content: [{ type: 'text', text: 'hi' }],
    } as FormattedMessageWithContent;
    prependAppContext(message, [{ serverName: 'maps', text: 'zoom 4' }]);
    expect(message.content).toEqual([{ type: 'text', text: `${block}\n\nhi` }]);
  });

  it('leaves messages without App context untouched', () => {
    const message = { role: 'user', content: 'hi' } as FormattedMessageWithContent;
    prependAppContext(message, undefined);
    prependAppContext(message, []);
    expect(message.content).toBe('hi');
  });
});

describe('mergeAppContextForCount', () => {
  it('counts stored App context on user turns only', () => {
    const stored = [{ serverName: 'maps', text: 'zoom 4' }];
    expect(mergeAppContextForCount('hi', stored, true)).toBe(
      '<mcp_app_context server="maps">\nzoom 4\n</mcp_app_context>\n\nhi',
    );
    expect(mergeAppContextForCount('hi', stored, false)).toBe('hi');
    expect(mergeAppContextForCount('hi', undefined, true)).toBe('hi');
  });
});
