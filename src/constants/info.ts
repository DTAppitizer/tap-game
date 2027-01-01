import {
  FF_MAX_GAP_MAX_SECONDS,
  FF_MAX_GAP_MIN_SECONDS,
  GIVE_UP_CONFIRM_MS,
  MERCY_EXTRA_GOAL_FRACTION,
} from './game';

// Text for the "i" pop-ups on the menu. Keep in sync with the game rules.
export type InfoContent = {
  title: string;
  paragraphs: string[];
  // [input label as shown on the menu, what it does]
  fields?: [string, string][];
};

const CHANCES =
  'Only prompts that are switched on are used, and their chances must add up to 100%. Changing Hold, Quick or Break automatically adjusts Tap to keep the total at 100%. If Tap is off, Hold and Quick adjust each other.';

export const INFO = {
  goal: {
    title: 'Goal',
    paragraphs: [
      'The goal is how many seconds you need to earn to win. You earn time by completing prompts: tap prompts earn a set amount each, holds and Quicks earn their full length, and breaks earn nothing.',
      'Penalties from Hard mode and extra time from Mercy mode are added on top of the goal.',
    ],
    fields: [
      ['Set goal', 'Use the same goal every game.'],
      ['Random goal', 'Each game picks a new goal somewhere between the min and max, including when you press Play again.'],
      ['Goal / Goal min / Goal max', 'In seconds. Decimals are allowed.'],
      [
        'Hide timer during game',
        'Hides the “to go” countdown, the progress bar and any penalty total, so you don’t know how close you are. Hold, Quick and Break countdowns still show.',
      ],
    ],
  },
  difficulty: {
    title: 'Difficulty',
    paragraphs: [
      'Difficulty decides what happens when you let go of a hold early or stop tapping during a Quick. Missing a prompt never ends the game. A prompt stays on screen until you finish it.',
    ],
    fields: [
      ['Easy mode', 'Your progress on that hold or Quick is saved. Press or tap again and it continues from where you stopped.'],
      ['Normal', 'That hold or Quick starts over from zero.'],
      ['Hard mode', 'Starts over like Normal, and time is added to your goal as a penalty (see below).'],
      [
        'No-touch break time (Hard)',
        'During a prompt, once you’ve gone this long without touching the screen, every extra second is added to the goal. The clock starts when the prompt appears or when you let go. Breaks don’t count.',
      ],
      ['Hold break penalty (Hard)', 'Seconds added to the goal each time you let go of a hold before it’s finished.'],
      ['Quick break penalty (Hard)', 'Seconds added to the goal each time a Quick is broken.'],
    ],
  },
  giveUp: {
    title: 'Give up mode',
    paragraphs: [
      `If you stop touching the screen for long enough during a prompt, the game pauses and asks “Tap if you want to continue” with a ${GIVE_UP_CONFIRM_MS / 1000} second countdown.`,
      'Tap to keep playing from where you left off. That tap only resumes the game and doesn’t count toward the prompt. If the countdown runs out, you lose.',
      'Your reward photo always unlocks after you give up, once the wait below is over. Mercy mode never applies to giving up.',
      'Breaks, the wait after a tap, and the gaps between taps during a Quick don’t count as not touching.',
      'Give up mode is always on. You have to fill in both fields before you can start.',
    ],
    fields: [
      ['No-touch time to ask', 'How many seconds without touching before the game asks if you want to continue.'],
      ['Photo unlocks after giving up', 'How long you wait after giving up before the photo is shown. Leaving to the menu before then skips it.'],
    ],
  },
  tap: {
    title: 'Tap prompt',
    paragraphs: [
      'The screen says TAP. Tap anywhere once to earn time.',
      'After you tap, you have to wait out the time that tap earns before the next prompt appears. Tapping again during that wait does nothing, so you can’t rush through the game.',
      CHANCES,
    ],
    fields: [
      ['Tap chance', 'How likely each new prompt is to be a tap.'],
      [
        'Each tap earns',
        'Seconds added toward the goal for every tap prompt you complete. It’s also how long you wait after tapping before the next prompt.',
      ],
    ],
  },
  hold: {
    title: 'Hold prompt',
    paragraphs: [
      'The screen says HOLD with a time. Press and keep your finger down until the countdown finishes. The goal counts down live while you hold, and you earn the full length when it’s done.',
      'If your finger was already down when the prompt appeared, lift it and press again. Using more than one finger is fine. The hold only ends when every finger is lifted.',
      CHANCES,
    ],
    fields: [
      ['Hold chance', 'How likely each new prompt is to be a hold.'],
      ['Hold min / Hold max', 'Each hold picks a random length between these, to the nearest 0.1 second.'],
    ],
  },
  quick: {
    title: 'Quick prompt',
    paragraphs: [
      'The screen says QUICK with a time. Tap rapidly, without stopping, until the countdown finishes. Your first tap starts it, and you earn the full length when it’s done.',
      'If you pause between taps for longer than the max time, the Quick is broken. What happens then depends on the difficulty.',
      CHANCES,
    ],
    fields: [
      ['Quick chance', 'How likely each new prompt is to be a Quick.'],
      ['Quick min / Quick max', 'Each Quick picks a random length between these, to the nearest 0.1 second.'],
      [
        'Max time between taps',
        `The longest pause allowed between taps, from ${FF_MAX_GAP_MIN_SECONDS}s to ${FF_MAX_GAP_MAX_SECONDS}s. Lower means you have to tap faster.`,
      ],
    ],
  },
  break: {
    title: 'Break',
    paragraphs: [
      'The screen says BREAK with a countdown. It’s a rest: you don’t need to touch anything, and the next prompt starts when the time runs out.',
      'Breaks earn no time, never come twice in a row, and don’t count toward Hard mode’s no-touch time or Give up mode.',
      CHANCES,
    ],
    fields: [
      ['Break chance', 'How likely each new prompt is to be a break.'],
      ['Break min / Break max', 'Each break picks a random length between these.'],
    ],
  },
  voice: {
    title: 'Voice prompts',
    paragraphs: [
      'When this is on, each new prompt is said out loud (“Tap”, “Hold”, “Quick”, “Break”), and so is “Tap if you want to continue”.',
      'Turn it off to play without sound. The prompts still show on screen as usual.',
    ],
  },
  record: {
    title: 'Film my session',
    paragraphs: [
      'When this is on, the front camera films you for the whole game. Nothing is shown on screen while you play; your phone or browser may show its own camera-in-use light.',
      'Filming starts when the game screen opens and stops when the game ends: when you reach the goal, or when you give up because the continue countdown ran out.',
      'After your photo is shown, tap the screen and press View video to watch it, or Save to keep it. If no photo is coming, the buttons show on the end screen instead.',
      'Saving: in the app it goes straight to your Photos. In a browser, your phone’s share sheet opens (on iPhone, choose Save Video), or the file downloads.',
      'The video stays on this device and is never uploaded. Unless you save it, it’s gone once you leave that game, so watch or save it before you press Play again or Menu.',
    ],
    fields: [
      [
        'Record sound',
        'Records sound with the video. While it’s on, the prompts are played from recorded voice clips instead of your device’s voice, because on iPhones the device voice stops the recording. If recording keeps failing, turn sound off.',
      ],
    ],
  },
  photo: {
    title: 'Reward photo',
    paragraphs: [
      'Choose a photo from your library or take one with the camera. On the menu it stays blurred, so you can’t see it until you’ve earned it.',
      'When it’s revealed, it fills the screen without cropping. Tap the photo to show the Play again and Menu buttons.',
      'The photo is kept until you fully close the app. It’s optional. Without one, winning shows a message instead.',
    ],
  },
  mercy: {
    title: 'Mercy mode',
    paragraphs: [
      '⚠ WARNING: With Mercy mode on, there’s a real chance your photo never shows up at all, even after you reach the goal. Only turn it on if you’re OK with that.',
      'When you reach the goal, the game rolls against the slider. If the roll passes, you see your photo. If it fails, there’s no mercy, and one of three outcomes happens, picked using the chances you set:',
      `• Add time: ${MERCY_EXTRA_GOAL_FRACTION[0] * 100}–${MERCY_EXTRA_GOAL_FRACTION[1] * 100}% of your starting goal is added, but never more than Add time max, and you keep playing. When you reach the new goal, it rolls again.`,
      '• Wait: you have to wait a random time between the wait min and max before the photo unlocks.',
      '• No photo: you won, but the photo isn’t shown this time.',
      'Mercy mode only works when a reward photo is chosen. It never applies when you give up. Giving up always shows the photo after Give up mode’s wait.',
    ],
    fields: [
      [
        'Chance for Mercy',
        '100% always shows the photo. 0% means there’s never mercy, so one of the outcomes below always happens. Anything in between is a mix.',
      ],
      ['Add time chance', 'Out of the no-mercy outcomes, how likely it is that more time is added to the goal.'],
      ['Add time max', 'The most time, in seconds, that one Add time can add to the goal.'],
      ['Wait chance', 'Out of the no-mercy outcomes, how likely it is that you have to wait before the photo shows.'],
      ['Wait min / Wait max', 'How long that wait can be, in seconds. Each time, a random length between these is picked.'],
      ['No photo chance', 'Out of the no-mercy outcomes, how likely it is that the photo isn’t shown at all.'],
      ['Outcome total', 'The three outcome chances must add up to 100%.'],
    ],
  },
} satisfies Record<string, InfoContent>;
