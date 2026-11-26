import { CodeBecomes } from './code-becomes'
import { CodeCard, FieldNotesPhone } from './code-sample'
import styles from './code-sample.module.css'
import { Dither, type DitherArt } from './dither'
import { IdeaStrip, PlaygroundIntro } from './playground'
import site from './site.module.css'

// A temporary page of ideas for the landing page's code sample section.
// Delete it and its route once one is picked.

const title = 'A native screen in one component'
const lede = 'A real text field and a live preview of what you type, without touching Swift or Kotlin.'

function CenteredHeading() {
  return (
    <div className={styles.centerHead}>
      <h2>{title}</h2>
      <p>{lede}</p>
    </div>
  )
}

export function CodeSampleIdeas() {
  return (
    <>
      <PlaygroundIntro title="Code sample ideas">
        Five ways to show the Field notes screen, each in the site&apos;s ruled column like the real section.
      </PlaygroundIntro>

      <IdeaStrip number="01" name="Editor and phone">
        The code next to the screen it makes, on an iPhone like the docs&apos; demos.
      </IdeaStrip>
      <EditorAndPhone />

      <IdeaStrip number="02" name="Typing">
        Idea 01 with the note typed into the field on a loop, the preview filling in as it goes and the line that handles
        it lit.
      </IdeaStrip>
      <Typing />

      <IdeaStrip number="03" name="Annotated">
        The full file with numbered notes in the margin: which lines become native views and which run in React.
      </IdeaStrip>
      <Annotated />

      <IdeaStrip number="04" name="Code becomes views">
        The code next to the native views it creates. Pointing at a view lights the lines behind it.
      </IdeaStrip>
      <Becomes />

      <IdeaStrip number="05" name="Dark band">
        The editor floating over the dithered launch photo on a dark band, with the headline set large beside it.
      </IdeaStrip>
      <DarkBand />
    </>
  )
}

function EditorAndPhone() {
  return (
    <section className={site.band}>
      <div className={`${site.col} ${styles.stack}`}>
        <CenteredHeading />
        <div className={styles.pair}>
          <CodeCard windowDots />
          <FieldNotesPhone />
        </div>
      </div>
    </section>
  )
}

function Typing() {
  return (
    <section className={site.band}>
      <div className={`${site.col} ${styles.stack}`}>
        <CenteredHeading />
        <div className={styles.pair}>
          <CodeCard windowDots lit={[10]} />
          <FieldNotesPhone typing />
        </div>
      </div>
    </section>
  )
}

function Annotated() {
  const notes = [
    { marker: '1', title: 'React state', detail: 'useState holds the note, like in any React app.' },
    { marker: '2', title: 'A UIView or ViewGroup', detail: 'View creates the platform view and Yoga lays it out.' },
    { marker: '3', title: 'A real text field', detail: 'TextInput is a UITextField on iOS and an EditText on Android.' },
    { marker: '4', title: 'Updated on the main thread', detail: 'Each keystroke sets state and the label updates in the same frame.' },
  ]
  return (
    <section className={site.band}>
      <div className={`${site.col} ${styles.stack}`}>
        <CenteredHeading />
        <div className={styles.annotated}>
          <CodeCard markers={{ 5: '1', 8: '2', 10: '3', 11: '4' }} />
          <div className={styles.notes}>
            {notes.map((note) => (
              <div key={note.marker} className={styles.note}>
                <span className={styles.marker}>{note.marker}</span>
                <span>
                  <b>{note.title}</b>
                  {note.detail}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

function Becomes() {
  return (
    <section className={site.band}>
      <div className={`${site.col} ${styles.stack}`}>
        <CenteredHeading />
        <CodeBecomes />
      </div>
    </section>
  )
}

/** The launch photo again, cropped so the arc rises behind the code card. */
const darkArt: DitherArt = { src: '/art/launch.jpg', zoom: 1.3, x: 0, top: 0.65, levels: [0.18, 0.75], gamma: 0.9 }

function DarkBand() {
  return (
    <section className={site.band}>
      <div className={`${site.col} ${site.noCross} ${styles.darkBand}`}>
        <div className={styles.darkArt}>
          <Dither art={darkArt} />
        </div>
        <div className={styles.darkCopy}>
          <h2>{title}</h2>
          <p>{lede}</p>
        </div>
        <CodeCard windowDots className={styles.darkCard} />
      </div>
    </section>
  )
}

