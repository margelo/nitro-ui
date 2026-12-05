import { registerHybridClass } from 'nitro-ui-web'
import { WebNavigationScreen, WebNavigationSharedElement } from './screen'
import { WebNavigationSplit } from './Split'
import { WebNavigationStack } from './Stack'
import { WebNavigationTabs } from './Tabs'

registerHybridClass('navigation.NavigationScreen', WebNavigationScreen)
registerHybridClass('navigation.NavigationSharedElement', WebNavigationSharedElement)
registerHybridClass('navigation.NavigationSplit', WebNavigationSplit)
registerHybridClass('navigation.NavigationStack', WebNavigationStack)
registerHybridClass('navigation.NavigationTabs', WebNavigationTabs)
