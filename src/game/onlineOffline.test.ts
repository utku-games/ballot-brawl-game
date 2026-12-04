/**
 * Tests for online play without a connection: the online menu says so, and hosting or joining (also from an invite
 * link) stops at once with the same message instead of waiting for a connect timeout.
 * Online failures that happen while the device is offline are explained as the missing connection too.
 * The flow gets a fake connectivity check and a shell that draws screens into jsdom.
 *
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LinkFailure } from '../net/linkFailure';
import type { Screen } from '../ui/screenKit';
import { failureText } from './linkFailureText';
import { OnlineFlow } from './onlineFlow';

const FIXED_RANDOM = 0.5;
const OFFLINE_TEXT = failureText(LinkFailure.Offline);

/** A flow whose shell draws each shown screen into the page, with the connection state given by online. */
function flowWith(online: () => boolean): OnlineFlow {
  const show = (make: (parent: HTMLElement) => Screen): void => {
    document.body.replaceChildren();
    make(document.body);
  };
  const shell = { show, showOverlay: vi.fn(), startMatch: vi.fn(), pickFighter: vi.fn(), showTitle: vi.fn() };
  return new OnlineFlow(shell, () => FIXED_RANDOM, online);
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('online play offline', () => {
  it('says on the online menu that online play needs a connection', () => {
    flowWith(() => false).open(null);
    expect(document.body.textContent).toContain(OFFLINE_TEXT);
  });

  it('shows no offline line when connected', () => {
    flowWith(() => true).open(null);
    expect(document.body.textContent).not.toContain(OFFLINE_TEXT);
  });

  it('keeps a given error line', () => {
    flowWith(() => false).open('Something else');
    expect(document.body.textContent).toContain('Something else');
  });

  it('stops joining an invite link at once when offline', async () => {
    await flowWith(() => false).join('ABCDE');
    expect(document.body.textContent).toContain(OFFLINE_TEXT);
    expect(document.body.textContent).not.toContain('Connecting');
  });

  it('stops hosting at once when offline', () => {
    flowWith(() => false).open(null);
    const host = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Host a room');
    host?.click();
    expect(host).toBeDefined();
    expect(document.body.textContent).toContain(OFFLINE_TEXT);
    expect(document.body.textContent).not.toContain('Connecting');
  });
});
