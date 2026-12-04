/**
 * Tests for what the menus' live region says when screens appear or are redrawn, and for choice announcements.
 * A new heading is announced with its status; a redraw with the same heading only announces a changed status.
 * Choices are announced as the group name followed by the option.
 */
import { describe, expect, it } from 'vitest';
import { choiceAnnouncement, screenAnnouncement } from './menuAnnouncement';

describe('screenAnnouncement', () => {
  it('announces the first screen with its status', () => {
    expect(screenAnnouncement(null, { heading: 'YOU WIN!', status: 'Damage taken this fight: 12' })).toBe('YOU WIN!. Damage taken this fight: 12');
  });

  it('announces a new heading alone when it has no status', () => {
    expect(screenAnnouncement({ heading: 'Brawl', status: '' }, { heading: 'Choose a fighter', status: '' })).toBe('Choose a fighter');
  });

  it('stays quiet when a screen is redrawn unchanged', () => {
    expect(screenAnnouncement({ heading: 'Brawl', status: '' }, { heading: 'Brawl', status: '' })).toBeNull();
  });

  it('announces only the changed status of a redrawn screen (room status)', () => {
    const before = { heading: 'Online lobby', status: 'Host: Choosing...' };
    expect(screenAnnouncement(before, { heading: 'Online lobby', status: 'Host: Lincoln' })).toBe('Host: Lincoln');
    expect(screenAnnouncement(before, { heading: 'Online lobby', status: '' })).toBeNull();
  });

  it('says nothing for a screen with neither heading nor status', () => {
    expect(screenAnnouncement(null, { heading: '', status: '' })).toBeNull();
  });
});

describe('choiceAnnouncement', () => {
  it('names the group and the option', () => {
    expect(choiceAnnouncement('Arena', 'The Rooftop')).toBe('Arena: The Rooftop');
  });
});
