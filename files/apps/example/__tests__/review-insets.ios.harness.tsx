import { createRef } from 'react'
import { expect, it, render, waitFor } from 'nitro-ui-harness'
import { createBottomTabNavigator, NavigationContainer, type BottomTabBarProps } from 'nitro-ui-navigation'
import { useRootContext, useSafeAreaInsets, View, type ViewController, type ViewRef } from 'nitro-ui-renderer'

const Tab = createBottomTabNavigator()
type Mode = 'native' | 'solid' | 'floating'
for (const first of ['native','solid','floating'] as const) {
  it(`checks screen insets and bounds starting ${first}`, async () => {
    let outer: ViewController | undefined
    const controllers = new Map<string, ViewController>()
    const reported = new Map<string, number>()
    const bar = createRef<ViewRef>()
    let navigation: BottomTabBarProps['navigation'] | undefined
    function Panel({name}:{name:string}) {
      controllers.set(name, useRootContext())
      reported.set(name, useSafeAreaInsets().bottom)
      return <View layout={{flex:1}} />
    }
    function One(){return <Panel name="One"/>}
    function Two(){return <Panel name="Two"/>}
    function Three(){return <Panel name="Three"/>}
    function Tabs({mode,extra=false}:{mode:Mode;extra?:boolean}) {
      outer = useRootContext()
      function custom(props:BottomTabBarProps) {
        navigation = props.navigation
        return <View ref={bar} layout={mode==='solid'?{height:64}:{height:64,position:'absolute',bottom:0,left:0,right:0}} />
      }
      return <NavigationContainer><Tab.Navigator tabBar={mode==='native'?undefined:custom}><Tab.Screen name="One" component={One}/><Tab.Screen name="Two" component={Two}/>{extra && <Tab.Screen name="Three" component={Three}/>}</Tab.Navigator></NavigationContainer>
    }
    const records: string[] = []
    const issues: string[] = []
    async function examine(name:string, mode:Mode) {
      await waitFor(() => expect(controllers.get(name)?.view.getFrame().height).toBeGreaterThan(0), { timeout:3000 })
      await new Promise<void>(resolve => setTimeout(resolve,650))
      const child=controllers.get(name)?.view
      if (!outer || !child) throw Error('No controller')
      const frame = child.getFrameInWindow()
      const root = outer.view.getFrameInWindow()
      const gap = root.y + root.height - frame.y - frame.height
      const bottom = child.safeAreaInsets.bottom
      const system = outer.view.safeAreaInsets.bottom
      const custom = bar.current?.getFrameInWindow()
      const log = `${name} requested=${mode} height=${frame.height} gap=${gap} inset=${bottom} hook=${reported.get(name)} system=${system} customY=${custom?.y}`
      records.push(log)
      expect(frame.width).toBeGreaterThan(0)
      if(mode==='native') expect(custom).toBeUndefined()
      if(custom) {
        const expectedGap = mode==='solid'?64:0
        const expectedInset = Math.max(0,system-expectedGap)
        if (Math.abs(gap-expectedGap)>1 || Math.abs(bottom-expectedInset)>1 || reported.get(name)!==bottom) issues.push(log)
      }
    }
    const tree = await render(<Tabs mode={first}/>)
    await examine('One',first)
    await tree.rerender(<Tabs mode="floating"/>)
    await examine('One','floating')
    if (navigation) {
      navigation.jumpTo('Two')
      await examine('Two','floating')
      await tree.rerender(<Tabs mode="floating" extra/>)
      await examine('Two','floating')
      await tree.rerender(<Tabs mode="solid"/>)
      await examine('Two','solid')
      await tree.rerender(<Tabs mode="native"/>)
      await examine('Two','native')
      await tree.rerender(<Tabs mode="solid"/>)
      await examine('Two','solid')
      navigation.jumpTo('One')
      await examine('One','solid')
    } else {
      await tree.rerender(<Tabs mode="native"/>)
      await examine('One','native')
    }
    console.log(records.join('\n'))
    expect(issues).toEqual([])
  },30000)
}
