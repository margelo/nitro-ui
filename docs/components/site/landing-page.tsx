import Link from 'next/link'
import { CodeTabs, type CodeFile } from './code-tabs'
import { CopyCommand } from './copy-command'
import { Dither, type DitherArt } from './dither'
import { Drift } from './drift'
import { createCommand, Hero } from './hero'
import { ArrowIcon, FeatureIcon } from './icons'
import { launchFull } from './hero-art'
import { SlantGrid } from './slant-grid'
import styles from './site.module.css'

const closingArt: DitherArt = { src: '/art/hero.jpg', top: 0.55, levels: [0.1, 0.85], gamma: 0.8 }

export function LandingPage() {
  return (
    <>
      <Hero art={launchFull} heroStyle="dark" centered headingLevel="h1" />
      <Lessons />
      <NativeViews />
      <NativeModules />
      <Ownership />
      <Features />
      <HowItRuns />
      <Agents />
      <Requirements />
      <Closing />
    </>
  )
}

function Lessons() {
  const lessons = [
    {
      title: 'Every layer between React and the screen costs you',
      detail: 'A React Nitro component creates the platform view itself. View is a UIView on iOS and a ViewGroup on Android, and Yoga lays it out.',
    },
    {
      title: 'A native module should take minutes',
      detail: 'Write a TypeScript spec, run one command and fill in the Swift and Kotlin classes. Nitrogen generates the bindings between them.',
    },
    {
      title: 'Upgrades should leave your app alone',
      detail: 'You own ios/ and android/ from the first commit. An SDK release ships a migration guide only when the native project has to change.',
    },
    {
      title: 'Build tools should get out of the way',
      detail: 'Bun runs the CLI and Rolldown bundles your code. Release builds ship Hermes bytecode instead of source.',
    },
  ]
  return (
    <section className={styles.band} id="lessons">
      <div className={`${styles.col} ${styles.sectionTop}`}>
        <div className={styles.featureHead}>
          <h2>Lessons, built in</h2>
          <p>Each part answers a problem we kept hitting while shipping native apps.</p>
        </div>
        <div className={`${styles.ruled} ${styles.four}`}>
          {lessons.map((lesson) => (
            <div key={lesson.title} className={styles.lesson}>
              <span className={`${styles.label} ${styles.accentLabel}`}>Lesson</span>
              <h3>{lesson.title}</h3>
              <p>{lesson.detail}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function NativeViews() {
  const rows = [
    ['View', 'UIView', 'ViewGroup'],
    ['Text', 'UILabel', 'TextView'],
    ['TextInput', 'UITextField', 'EditText'],
    ['TextInput multiline', 'UITextView', 'EditText'],
    ['List', 'UICollectionView', 'RecyclerView'],
  ]
  return (
    <section className={styles.band}>
      <div className={`${styles.col} ${styles.outcome}`}>
        <div className={styles.heading}>
          <h2>Components are platform views</h2>
          <p>
            View, Text, TextInput and List create the UIKit and Android classes you would write by hand, so there is no extra view
            layer to debug. Yoga lays them out.
          </p>
        </div>
        <div className={styles.card}>
          <div className={styles.mapWrap}>
            <table className={styles.map}>
              <thead>
                <tr>
                  <th className={styles.label}>React</th>
                  <th className={styles.label}>iOS</th>
                  <th className={styles.label}>Android</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(([component, ios, android]) => (
                  <tr key={component}>
                    <td>{component}</td>
                    <td>{ios}</td>
                    <td>{android}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  )
}

const K = ({ children }: { children: string }) => <span className={styles.k}>{children}</span>
const S = ({ children }: { children: string }) => <span className={styles.s}>{children}</span>
const T = ({ children }: { children: string }) => <span className={styles.t}>{children}</span>
const D = ({ children }: { children: string }) => <span className={styles.d}>{children}</span>

/** The files `react-nitro module Greeter` scaffolds, as the CLI writes them, and a use of the module. */
const moduleFiles: CodeFile[] = [
  {
    name: 'Greeter.nitro.ts',
    code: (
      <>
        <K>import</K> {'{ Android, iOS, '}
        <K>type</K> {'HybridObject } '}
        <K>from</K> <S>{"'nitro-core'"}</S>
        {'\n\n'}
        <K>export</K> {'* '}
        <K>from</K> <S>{"'#nitro/Greeter'"}</S>
        {'\n\n'}
        <D>@</D>
        {'iOS({ language: '}
        <S>{"'swift'"}</S>
        {', implementation: { className: '}
        <S>{"'HybridGreeter'"}</S>
        {' } })\n'}
        <D>@</D>
        {'Android({ language: '}
        <S>{"'kotlin'"}</S>
        {', implementation: { className: '}
        <S>{"'HybridGreeter'"}</S>
        {' } })\n'}
        <K>export declare class</K> <T>Greeter</T> <K>extends</K> <T>HybridObject</T>
        {' {\n  '}
        <K>public constructor</K>
        {'()\n  getMessage(): '}
        <T>string</T>
        {'\n}'}
      </>
    ),
  },
  {
    name: 'HybridGreeter.swift',
    code: (
      <>
        <K>internal import</K>
        {' NitroModules\n\n'}
        <K>final class</K> <T>HybridGreeter</T>
        {': '}
        <T>HybridGreeterSpec</T>
        {' {\n  '}
        <K>func</K>
        {' getMessage() '}
        <K>throws</K>
        {' -> '}
        <T>String</T>
        {' {\n    '}
        <K>return</K> <S>{'"Hello from Greeter"'}</S>
        {'\n  }\n}'}
      </>
    ),
  },
  {
    name: 'HybridGreeter.kt',
    code: (
      <>
        <K>package</K>
        {' com.margelo.nitro.app.greeter\n\n'}
        <K>class</K> <T>HybridGreeter</T>
        {' : '}
        <T>HybridGreeterSpec</T>
        {'() {\n  '}
        <K>override fun</K>
        {' getMessage(): '}
        <T>String</T>
        {' = '}
        <S>{'"Hello from Greeter"'}</S>
        {'\n\n  '}
        <K>companion object</K>
        {' : '}
        <T>HybridGreeterSpec.Companion</T>
        {' {\n    '}
        <K>override fun</K>
        {' constructor() = HybridGreeter()\n  }\n}'}
      </>
    ),
  },
  {
    name: 'App.tsx',
    code: (
      <>
        <K>import</K> {'{ Text } '}
        <K>from</K> <S>{"'react-nitro-renderer'"}</S>
        {'\n'}
        <K>import</K> {'{ Greeter } '}
        <K>from</K> <S>{"'app-greeter'"}</S>
        {'\n\n'}
        <K>const</K>
        {' greeter = '}
        <K>new</K> <T>Greeter</T>
        {'()\n\n'}
        <K>export function</K> <T>Greeting</T>
        {'() {\n  '}
        <K>return</K> <D>{'<'}</D>
        <T>Text</T>
        <D>{'>'}</D>
        {'{greeter.getMessage()}'}
        <D>{'</'}</D>
        <T>Text</T>
        <D>{'>'}</D>
        {'\n}'}
      </>
    ),
  },
]

function NativeModules() {
  return (
    <section className={styles.band}>
      <div className={`${styles.col} ${styles.outcome}`}>
        <div className={styles.heading}>
          <h2>A native module in one command</h2>
          <p>
            <code>bun run react-nitro module Greeter</code> scaffolds a typed spec with Swift and Kotlin implementations. Nitrogen
            generates the bindings, and your app imports the module like any other package.
          </p>
        </div>
        <CodeTabs label="Greeter module files" files={moduleFiles} />
      </div>
    </section>
  )
}

function Ownership() {
  const tree = [
    { path: 'src/App.tsx', note: 'Your UI', kind: 'plain' },
    { path: 'ios/', note: 'Yours, in Git', kind: 'own' },
    { path: 'android/', note: 'Yours, in Git', kind: 'own' },
    { path: 'Modules/', note: 'Local Nitro modules', kind: 'plain' },
    { path: 'Greeter/', note: '', kind: 'nested' },
    { path: 'app.json', note: 'Entry and modules', kind: 'plain' },
    { path: '.nitro/', note: 'Generated, ignored', kind: 'generated' },
  ]
  return (
    <section className={styles.band}>
      <div className={`${styles.col} ${styles.flush}`}>
        <div className={styles.split}>
          <div className={styles.splitText}>
            <div className={styles.heading}>
              <h2>Your native projects stay yours</h2>
              <p>
                The starter creates <code>ios/</code> and <code>android/</code> once, and you check them in. Change signing,
                delegates, Gradle and targets as you like. The CLI never rewrites them. Its build glue lives in{' '}
                <code>.nitro/</code>, which you can delete at any time.
              </p>
            </div>
            <Link className={`${styles.btn} ${styles.outline}`} href="/docs/builds">
              <Drift />
              Builds and upgrades
              <ArrowIcon />
            </Link>
          </div>
          <div className={styles.plate}>
            <SlantGrid />
            <div className={styles.card}>
              <div className={styles.bar}>
                <span className={`${styles.barTitle} ${styles.label}`}>MyApp</span>
              </div>
              <ul className={styles.tree}>
                {tree.map((entry) => {
                  let pathClass: string | undefined
                  if (entry.kind === 'own') {
                    pathClass = styles.own
                  } else if (entry.kind === 'generated') {
                    pathClass = styles.generated
                  } else {
                    pathClass = undefined
                  }
                  return (
                    <li key={entry.path} className={entry.kind === 'nested' ? styles.nested : undefined}>
                      <span className={pathClass}>{entry.path}</span>
                      <span>{entry.note}</span>
                    </li>
                  )
                })}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function Features() {
  const features = [
    { icon: 'lists', title: 'Lists', detail: 'Native list views with cell recycling, data sources, horizontal scrolling and content padding.' },
    { icon: 'input', title: 'Text input', detail: 'Single-line and multiline fields with selection, marked text and synchronous edit decisions.' },
    {
      icon: 'navigation',
      title: 'Navigation',
      detail: "React Navigation's core on UINavigationController and AndroidX Fragments, with shared element transitions.",
    },
    { icon: 'images', title: 'Images', detail: 'Bundled, web and SVG images, with transforms and image data import and export.' },
    { icon: 'type', title: 'Type and effects', detail: 'System text styles, bundled fonts, line layout, linear gradients and alpha masks.' },
    {
      icon: 'network',
      title: 'Networking and storage',
      detail: 'fetch with request headers, WebSockets with text and binary messages, and MMKV for key-value data.',
    },
  ] satisfies { icon: Parameters<typeof FeatureIcon>[0]['name']; title: string; detail: string }[]
  return (
    <section className={styles.band} id="features">
      <div className={`${styles.col} ${styles.sectionTop}`}>
        <div className={styles.featureHead}>
          <h2>Already in the alpha</h2>
          <p>The pieces most apps need in their first week, each built on the platform&apos;s own views.</p>
        </div>
        <div className={`${styles.ruled} ${styles.three}`}>
          {features.map((feature) => (
            <div key={feature.title} className={styles.feature}>
              <FeatureIcon name={feature.icon} />
              <h3>{feature.title}</h3>
              <p>{feature.detail}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function HowItRuns() {
  return (
    <section className={styles.band} id="how-it-runs">
      <div className={`${styles.col} ${styles.sectionTop}`}>
        <div className={styles.featureHead}>
          <h2>From TSX to a native view</h2>
          <p>Four steps, each handled by a package you can read in the repository.</p>
        </div>
        <div className={`${styles.ruled} ${styles.four}`}>
          <div className={styles.step}>
            <span className={`${styles.label} ${styles.accentLabel}`}>01 Build</span>
            <h3>Rolldown bundles</h3>
            <p>Your TSX becomes one bundle. Release builds compile it to Hermes bytecode.</p>
          </div>
          <div className={styles.step}>
            <span className={`${styles.label} ${styles.accentLabel}`}>02 Run</span>
            <h3>Hermes executes</h3>
            <p>
              The static_h engine runs the bundle. <code>react-nitro-runtime</code> adds timers, fetch and console.
            </p>
          </div>
          <div className={styles.step}>
            <span className={`${styles.label} ${styles.accentLabel}`}>03 Render</span>
            <h3>React reconciles</h3>
            <p>
              <code>react-nitro-renderer</code> applies each change. Yoga computes layout through generated bindings.
            </p>
          </div>
          <div className={styles.step}>
            <span className={`${styles.label} ${styles.accentLabel}`}>04 Native</span>
            <h3>Nitro calls the platform</h3>
            <p>Views are created and updated in Swift on iOS and Kotlin on Android.</p>
          </div>
        </div>
      </div>
    </section>
  )
}

function Agents() {
  const skills = [
    { name: 'react-nitro', detail: 'Find and use the SDK package docs when building features or configuring builds.' },
    { name: 'react-nitro-native-code', detail: 'Create or extend app-local native modules and native views.' },
    { name: 'react-nitro-upgrade', detail: 'Check and apply native project migrations after an SDK upgrade.' },
  ]
  return (
    <section className={styles.band}>
      <div className={`${styles.col} ${styles.outcome}`}>
        <div className={styles.heading}>
          <h2>Your coding agent knows the SDK</h2>
          <p>
            Every new app ships with agent skills. They point to the docs of each installed package and walk an agent through
            native modules and upgrades.
          </p>
        </div>
        <div className={styles.card}>
          <div className={styles.bar}>
            <span className={`${styles.barTitle} ${styles.label}`}>.agents/skills</span>
          </div>
          <ul className={styles.skills}>
            {skills.map((skill) => (
              <li key={skill.name}>
                <code>{skill.name}</code>
                <p>{skill.detail}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

function Requirements() {
  const requirements = [
    { label: 'Your Mac', title: 'Apple Silicon and Bun', detail: 'Releases ship Hermes compilers for macOS on arm64.' },
    { label: 'iOS', title: 'iOS 16 or newer', detail: 'Built with Xcode 27.' },
    { label: 'Android', title: 'Android 8.0 (API 26) or newer', detail: 'JDK 17, SDK 36, NDK 29 and CMake 3.22.' },
  ]
  return (
    <section className={styles.band}>
      <div className={`${styles.col} ${styles.sectionTop}`}>
        <div className={styles.featureHead}>
          <h2>What you need today</h2>
          <p>Alpha releases are built and tested on Apple Silicon Macs.</p>
        </div>
        <div className={`${styles.ruled} ${styles.three}`}>
          {requirements.map((requirement) => (
            <div key={requirement.label} className={styles.requirement}>
              <span className={styles.label}>{requirement.label}</span>
              <b>{requirement.title}</b>
              <p>{requirement.detail}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function Closing() {
  return (
    <section className={`${styles.band} ${styles.closing}`} id="get-started">
      <div className={styles.col}>
        <div className={styles.art}>
          <Dither art={closingArt} />
        </div>
        <div className={styles.closingCopy}>
          <h2>Start building</h2>
          <div className={styles.actions}>
            <CopyCommand command={createCommand} />
            <Link className={`${styles.btn} ${styles.outline}`} href="/docs">
              <Drift />
              Read the docs
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
