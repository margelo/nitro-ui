import { ComponentExample } from './component-example'
import styles from './component-example.module.css'

const notes = [
  { title: 'River walk', detail: 'Riverside · 3.2 km' },
  { title: 'Orchard gate', detail: 'Old orchard · 2.4 km' },
  { title: 'Willow bridge', detail: 'Wetlands · 4.1 km' },
  { title: 'Hilltop bench', detail: 'Ridgeline · 5.6 km' },
  { title: 'Lake shore', detail: 'Lakeside · 2.8 km' },
]

const code = `const renderers: ListRenderers<Rows> = {
  note: ({ item }) => (
    <NoteRow note={item.data} />
  ),
}

<List
  dataSource={notes}
  renderers={renderers}
/>`

export function ListExample() {
  return (
    <ComponentExample
      name="List"
      title="Field notes"
      caption="Each note in the data source uses the same row renderer."
      code={code}
      highlight="renderers={renderers}"
    >
      <ul className={styles.notes}>
        {notes.map(note => (
          <li key={note.title}>
            <span className={styles.notebook} aria-hidden="true" />
            <div>
              <strong>{note.title}</strong>
              <small>{note.detail}</small>
            </div>
          </li>
        ))}
      </ul>
    </ComponentExample>
  )
}
