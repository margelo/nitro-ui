import type { DitherArt } from './dither'
import type { HeroStyle } from './hero'
import type { HeroVideo } from './tinted-video'

// The photos the heroes print, each tuned for the tones it prints in. They are
// from Unsplash, under the Unsplash License; credits are in public/art/README.md.

/** The landing page's hero: SpaceX's launch arc, cropped so the arc rises on the left. */
export const launchFull: DitherArt = { src: '/art/launch.jpg', zoom: 1.3, x: 0.95, top: 0.7, levels: [0.18, 0.75], gamma: 0.9 }

/** A cheetah at full sprint along a fence, cropped low so it runs under the headline. */
export const cheetah: DitherArt = { src: '/art/cheetah.jpg', top: 0.45, levels: [0.3, 0.78], gamma: 1.2 }

/** A cheetah drawn into sand dunes of fine lines, drawn as ink at full resolution so the lines stay crisp. */
export const cheetahLines: DitherArt = { src: '/art/cheetah-lines.jpg', top: 0.75, levels: [0.25, 0.9], ink: true }

/** The drawing cropped to its foot and set higher in a faded hero, so the whole cheetah shows under the copy. */
export const cheetahLinesLow: DitherArt = { ...cheetahLines, top: 1 }
export const cheetahLinesPlacement = { top: 150, height: 520 }
/** Where the copy sits over it: between the default top and centred. */
export const cheetahLinesCopyTop = 130
/**
 * The line cheetah animated: the strip of the clip the hero shows, full width and grey.
 * AV1 for browsers that play it (about 1 MB), H.264 for the rest (about 1.2 MB),
 * and a 35 KB half-width AVIF of the first frame to show until the clip loads.
 */
export const cheetahLinesVideo: HeroVideo = {
  sources: [
    { src: '/video/cheetah-lines.av1.mp4', type: 'video/mp4; codecs="av01.0.08M.08"' },
    { src: '/video/cheetah-lines.mp4', type: 'video/mp4' },
  ],
  poster: '/video/cheetah-lines-poster.avif',
}

/**
 * The same clip at half speed: ffmpeg generates a frame between each pair of
 * the original 24 fps, then it plays back at 24 fps for 10 seconds, so the
 * slow motion stays smooth, then sharpens it to firm up the generated frames.
 * AV1 about 1.6 MB, H.264 about 1.7 MB.
 */
export const cheetahLinesSlowVideo: HeroVideo = {
  sources: [
    { src: '/video/cheetah-lines-slow.av1.mp4', type: 'video/mp4; codecs="av01.0.08M.08"' },
    { src: '/video/cheetah-lines-slow.mp4', type: 'video/mp4' },
  ],
  poster: '/video/cheetah-lines-poster.avif',
}

/** A cheetah running through streaks of white lines under grey mountains. */
const cheetahMountainsSrc = '/art/cheetah-mountains.jpg'

export const mountains: DitherArt = { src: '/art/hero.jpg', top: 0.35, levels: [0.12, 0.95], gamma: 0.8 }

const trailsReversed: DitherArt = { src: '/art/trails.jpg', invert: true, levels: [0.08, 0.92], gamma: 1.3 }

export const heroIdeas: {
  number: string
  name: string
  note: string
  credit?: { by: string; url: string }
  art: DitherArt
  heroStyle: HeroStyle
  /** Places the photo in the band, for ideas whose photo sits lower than the fade's default. */
  artPlacement?: { top: number; height: number }
  /** Centres the copy top to bottom, like the landing page's hero. */
  centered?: boolean
  /** Sets the copy this many pixels from the top. */
  copyTop?: number
  /** A looping video to play in place of the photo. */
  video?: HeroVideo
}[] = [
  {
    number: '11c',
    name: 'Line cheetah, video',
    note: 'Idea 11b with the drawing animated: a five-second loop that autoplays muted and is tinted orange like the still.',
    art: cheetahLinesLow,
    heroStyle: 'fade',
    artPlacement: cheetahLinesPlacement,
    copyTop: cheetahLinesCopyTop,
    video: cheetahLinesVideo,
  },
  {
    number: '11d',
    name: 'Line cheetah, video, slow motion',
    note: 'Idea 11c at half speed, with a generated frame between each original one so the slow motion stays smooth, and sharpened. This is the landing page hero.',
    art: cheetahLinesLow,
    heroStyle: 'fade',
    artPlacement: cheetahLinesPlacement,
    copyTop: cheetahLinesCopyTop,
    video: cheetahLinesSlowVideo,
  },
  {
    number: '13',
    name: 'Wave cheetah, tinted',
    note: 'A cheetah over thin wavy lines, drawn as orange ink and laid out like 11b.',
    art: { src: '/art/cheetah-waves.jpg', top: 1, levels: [0.45, 0.9], ink: true },
    heroStyle: 'fade',
    artPlacement: cheetahLinesPlacement,
    copyTop: cheetahLinesCopyTop,
  },
  {
    number: '13b',
    name: 'Wave cheetah, darker lines, tinted',
    note: 'Idea 13 with darker wave lines, so the waves print stronger while the cheetah keeps its spots.',
    art: { src: '/art/cheetah-waves-dark.jpg', top: 1, levels: [0.4, 0.92], ink: true },
    heroStyle: 'fade',
    artPlacement: cheetahLinesPlacement,
    copyTop: cheetahLinesCopyTop,
  },
  {
    number: '14',
    name: 'Dune cheetah, tinted',
    note: 'A cheetah running across bold dune lines, drawn as orange ink and laid out like 11b.',
    art: { src: '/art/cheetah-dunes.jpg', top: 1, levels: [0.25, 0.9], ink: true },
    heroStyle: 'fade',
    artPlacement: cheetahLinesPlacement,
    copyTop: cheetahLinesCopyTop,
  },
  {
    number: '12',
    name: 'Mountain cheetah, dithered',
    note: 'A cheetah running through streaks of lines under grey mountains, printed in dots. The grey sky prints cream behind the headline.',
    art: { src: cheetahMountainsSrc, top: 1, levels: [0.15, 0.72], gamma: 1.1 },
    heroStyle: 'full',
  },
  {
    number: '12b',
    name: 'Mountain cheetah, tinted',
    note: 'The same image drawn as orange ink at full resolution, so the streaks stay crisp.',
    art: { src: cheetahMountainsSrc, top: 1, levels: [0.2, 0.78], ink: true },
    heroStyle: 'full',
  },
  {
    number: '11',
    name: 'Line cheetah',
    note: 'A cheetah drawn into dunes of fine lines, across the whole hero.',
    art: cheetahLines,
    heroStyle: 'full',
  },
  {
    number: '11b',
    name: 'Line cheetah, faded',
    note: 'The same drawing faded into the page under the headline, the cheetah running under the buttons.',
    art: cheetahLinesLow,
    heroStyle: 'fade',
    artPlacement: cheetahLinesPlacement,
    copyTop: cheetahLinesCopyTop,
  },
  {
    number: '10',
    name: 'Cheetah',
    note: 'A cheetah at full sprint along a fence, low in the hero and fading into the page under the headline.',
    art: cheetah,
    heroStyle: 'fade',
  },
  {
    number: '00',
    name: 'Mountains',
    note: 'The first draft, for comparison.',
    credit: { by: 'Nathan Anderson', url: 'https://unsplash.com/photos/roZgc7SXXmI' },
    art: mountains,
    heroStyle: 'fade',
  },
  {
    number: '01',
    name: 'Light trails, reversed',
    note: 'A highway at night printed in reverse: the dark sky turns to cream and the trails to brown and orange.',
    credit: { by: 'Christian Englmeier', url: 'https://unsplash.com/photos/timelapse-on-road-J7EUjSlNQtg' },
    art: { ...trailsReversed, top: 0.65, levels: [0.15, 0.97], gamma: 1.6 },
    heroStyle: 'fade',
    artPlacement: { top: 110, height: 640 },
  },
  {
    number: '01b',
    name: 'Light trails, reversed, full bleed',
    note: 'Idea 01 without the fade: the trails run from the bottom left to the upper right, and the slanted grid reaches the bottom.',
    credit: { by: 'Christian Englmeier', url: 'https://unsplash.com/photos/timelapse-on-road-J7EUjSlNQtg' },
    art: { ...trailsReversed, zoom: 1.5, x: 0.4, top: 0.22 },
    heroStyle: 'full',
  },
  {
    number: '01b2',
    name: 'Light trails, reversed, full bleed, wider',
    note: 'Idea 01b stretched to the right, so the far end of the upper trail runs past the edge.',
    credit: { by: 'Christian Englmeier', url: 'https://unsplash.com/photos/timelapse-on-road-J7EUjSlNQtg' },
    art: { ...trailsReversed, crop: [0.133, 0.16, 0.72, 0.66] },
    heroStyle: 'full',
  },
  {
    number: '01c',
    name: 'Light trails, reversed, stretched',
    note: 'Stretched so every trail meets in the top right corner. Where a letter crosses a dark stretch of trail, that part of the letter turns cream.',
    credit: { by: 'Christian Englmeier', url: 'https://unsplash.com/photos/timelapse-on-road-J7EUjSlNQtg' },
    art: { ...trailsReversed, crop: [0, 0.32, 0.69, 0.72], textMap: true },
    heroStyle: 'full',
  },
  {
    number: '02',
    name: 'Light trails',
    note: 'The same photo printed straight: orange streaks on a brown ground under the headline.',
    credit: { by: 'Christian Englmeier', url: 'https://unsplash.com/photos/timelapse-on-road-J7EUjSlNQtg' },
    art: { src: '/art/trails.jpg', top: 0.5, levels: [0.02, 0.7], gamma: 0.8 },
    heroStyle: 'fade',
    artPlacement: { top: 110, height: 640 },
  },
  {
    number: '02b',
    name: 'Light trails, full bleed',
    note: 'Idea 02 across the whole hero with no fade: light text, light grid lines and turned-around buttons on the dark ground.',
    credit: { by: 'Christian Englmeier', url: 'https://unsplash.com/photos/timelapse-on-road-J7EUjSlNQtg' },
    art: { src: '/art/trails.jpg', zoom: 1.5, x: 0.4, top: 0.22, levels: [0.02, 0.7], gamma: 0.8 },
    heroStyle: 'dark',
  },
  {
    number: '02b2',
    name: 'Light trails, full bleed, wider',
    note: 'Idea 02b stretched to the right like 01b2, the trails a little lower so the intro stays on the dark sky.',
    credit: { by: 'Christian Englmeier', url: 'https://unsplash.com/photos/timelapse-on-road-J7EUjSlNQtg' },
    art: { src: '/art/trails.jpg', crop: [0.133, 0.12, 0.72, 0.62], levels: [0.02, 0.7], gamma: 0.8 },
    heroStyle: 'dark',
  },
  {
    number: '03',
    name: 'Rocket launch, reversed',
    note: 'A launch arc over the water, printed in reverse so the arc draws in brown across a cream sky.',
    credit: { by: 'SpaceX', url: 'https://unsplash.com/photos/rocket-launch-arc-over-dark-water-TV2gg2kZD1o' },
    art: { src: '/art/launch.jpg', invert: true, top: 0.6, levels: [0.2, 0.84], gamma: 1.2 },
    heroStyle: 'fade',
    artPlacement: { top: 40, height: 700 },
  },
  {
    number: '04',
    name: 'Rocket launch',
    note: 'The launch printed straight: a bright orange arc and plume on a dark brown sky.',
    credit: { by: 'SpaceX', url: 'https://unsplash.com/photos/rocket-launch-arc-over-dark-water-TV2gg2kZD1o' },
    art: { src: '/art/launch.jpg', top: 0.6, levels: [0.18, 0.75], gamma: 0.9 },
    heroStyle: 'fade',
    artPlacement: { top: 40, height: 700 },
  },
  {
    number: '04b',
    name: 'Rocket launch, full bleed',
    note: 'Idea 04 across the whole hero with no fade.',
    credit: { by: 'SpaceX', url: 'https://unsplash.com/photos/rocket-launch-arc-over-dark-water-TV2gg2kZD1o' },
    art: launchFull,
    heroStyle: 'dark',
  },
  {
    number: '05',
    name: 'Molten metal',
    note: 'A foundry pour. The hottest metal prints cream and orange, the shop floor brown.',
    credit: { by: 'Enlightening Images', url: 'https://unsplash.com/photos/a-man-is-working-on-a-piece-of-metal-4VD8jGT2Haw' },
    art: { src: '/art/molten.jpg', top: 0.55, levels: [0.14, 0.85], gamma: 1 },
    heroStyle: 'fade',
  },
  {
    number: '06',
    name: 'Dunes',
    note: 'Sand ridges under a bright sky. Already close to the palette, so the least is lost in the print.',
    credit: { by: 'Dylan Jenkinson', url: 'https://unsplash.com/photos/brown-sand-under-blue-sky-during-daytime-NZy-F0JNbXc' },
    art: { src: '/art/dunes.jpg', top: 0.85, levels: [0.18, 0.92], gamma: 0.9 },
    heroStyle: 'fade',
  },
  {
    number: '07',
    name: 'Bridge from above',
    note: 'A cable-stayed bridge in fog, seen from above. Its cables fan out on steep diagonals.',
    credit: {
      by: 'CHUTTERSNAP',
      url: 'https://unsplash.com/photos/gray-concrete-bridge-on-body-of-water-in-aerial-photography--gS54SWrHMg',
    },
    art: { src: '/art/bridge.jpg', top: 0.5, levels: [0.42, 0.82], gamma: 1.1 },
    heroStyle: 'fade',
  },
  {
    number: '08',
    name: 'Jet engine',
    note: 'A turbofan seen head on. The blades spiral into the hub under the buttons.',
    credit: { by: 'Joao', url: 'https://unsplash.com/photos/a-black-and-white-photo-of-a-jet-engine-dqrwTvNAAH0' },
    art: { src: '/art/engine.jpg', top: 0.55, levels: [0.04, 0.8], gamma: 0.9 },
    heroStyle: 'fade',
  },
  {
    number: '09',
    name: 'Sparks',
    note: 'Steel wool spun at night, its sparks thrown out in long orange arcs.',
    credit: { by: 'Cody Board', url: 'https://unsplash.com/photos/panning-photography-of-fire-dancers-PSj_dlu_rGg' },
    art: { src: '/art/sparks.jpg', top: 0.55, levels: [0.03, 0.7], gamma: 0.8 },
    heroStyle: 'fade',
  },
]
