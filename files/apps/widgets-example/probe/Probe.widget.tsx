function Label(props: { text: string }): any {
  return props.text
}

export function Card(props: { count: number }) {
  const doubled = props.count * 2
  return <Label text={String(doubled)} />
}
