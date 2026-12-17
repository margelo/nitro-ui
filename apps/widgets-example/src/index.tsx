import { registerApp } from 'nitro-ui-renderer'
import { Widgets } from 'nitro-ui-widgets'
import agenda from '../widgets/Agenda.widget'
import week from '../widgets/Week.widget'
import { App } from './App'

// On Android the app renders widget timelines for the home screen, so it lists every widget it ships.
// On iOS the widget extension renders them itself and this does nothing.
Widgets.register([agenda, week])

registerApp(App)
