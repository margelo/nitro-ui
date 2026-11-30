import type { DitherArt } from './dither'
import { Closing } from './landing-page'
import { IdeaStrip, PlaygroundIntro } from './playground'

// A temporary page of image ideas for the closing call to action.
// Delete it and its route once one is picked.

const ideas: { number: string; name: string; note: string; art: DitherArt; fade?: boolean }[] = [
  {
    number: '00',
    name: 'Current mountain',
    note: 'The snowy mountain photo the section has now, for comparison.',
    art: { src: '/art/hero.jpg', top: 0.55, levels: [0.1, 0.85], gamma: 0.8 },
  },
  {
    number: '01',
    name: 'Waves cheetah',
    note: 'The calmer line art: thin waves with the cheetah faint under the buttons, like the hero settling down.',
    art: { src: '/art/cheetah-waves.jpg', top: 1, levels: [0.25, 0.92], ink: true },
  },
  {
    number: '02',
    name: 'Dune lines',
    note: 'The bottom of the dunes artwork, cropped below the cheetah: dense lines that feel closest to the hero.',
    art: { src: '/art/cheetah-dunes.jpg', top: 1, levels: [0.25, 0.9], ink: true },
  },
  {
    number: '03',
    name: 'Mountains cheetah',
    note: 'The cheetah running under the buttons on streaked ground, keeping the mountain idea in line art.',
    art: { src: '/art/cheetah-mountains.jpg', top: 1, levels: [0.25, 0.9], ink: true },
  },
  {
    number: '04',
    name: 'Lines only',
    note: 'The hero artwork cropped to the waves above the cheetah, so the page ends on the same lines without repeating the animal.',
    art: { src: '/art/cheetah-lines.jpg', top: 0.2, levels: [0.25, 0.9], ink: true },
  },
  {
    number: '04B',
    name: 'Lines only, no fade',
    note: 'Idea 04 with the lines running all the way to the top of the section instead of fading into the page.',
    art: { src: '/art/cheetah-lines.jpg', top: 0.2, levels: [0.25, 0.9], ink: true },
    fade: false,
  },
  {
    number: '04C',
    name: 'Lines only, on orange',
    note: 'Idea 04B turned around: the lines in the page colour on a solid orange section.',
    art: { src: '/art/cheetah-lines.jpg', top: 0.2, levels: [0.25, 0.9], ink: true, invert: true },
    fade: false,
  },
  {
    number: '05',
    name: 'Waves only',
    note: 'The quiet waves from idea 01 without the cheetah: the lightest option.',
    art: { src: '/art/cheetah-waves.jpg', top: 0.3, levels: [0.25, 0.92], ink: true },
  },
]

/** Each image in the real closing section, numbered. */
export function ClosingIdeas() {
  return (
    <>
      <PlaygroundIntro title="Closing image ideas">
        Each image in the real Start building section, tinted like the hero.
      </PlaygroundIntro>
      {ideas.map((idea) => (
        <div key={idea.number}>
          <IdeaStrip number={idea.number} name={idea.name}>
            {idea.note}
          </IdeaStrip>
          <Closing art={idea.art} fade={idea.fade ?? true} />
        </div>
      ))}
    </>
  )
}
