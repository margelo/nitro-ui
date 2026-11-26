import { Hero } from './hero'
import { heroIdeas } from './hero-art'
import { IdeaStrip, PlaygroundIntro } from './playground'

// A temporary page of hero photo ideas, to pick one for the landing page.
// Delete it, its route and the unused photos in public/art once the hero is settled.

/** Each photo in the real hero, numbered, with a line on what it does and who took it. */
export function HeroIdeas() {
  return (
    <>
      <PlaygroundIntro title="Hero image ideas">
        Each photo printed in the site&apos;s brown, orange and cream, in the real hero. Every photo is free under the Unsplash
        License.
      </PlaygroundIntro>
      {heroIdeas.map((idea) => (
        <div key={idea.number}>
          <IdeaStrip number={idea.number} name={idea.name}>
            {idea.note}
            {idea.credit && (
              <>
                {' '}
                Photo by <a href={idea.credit.url}>{idea.credit.by}</a> on Unsplash.
              </>
            )}
          </IdeaStrip>
          <Hero art={idea.art} heroStyle={idea.heroStyle} headingLevel="p" artPlacement={idea.artPlacement} centered={idea.centered}
            copyTop={idea.copyTop}
            video={idea.video}
          />
        </div>
      ))}
    </>
  )
}
