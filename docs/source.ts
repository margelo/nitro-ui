import { docs } from '@/.source/server'
import { loader } from 'fumadocs-core/source'

const pages = docs.toFumadocsSource()
export const source = loader({ baseUrl: '/docs', source: pages })
