import { createRef } from 'react'
import { expect, it, render, waitFor } from 'nitro-ui-harness'
import { createBottomTabNavigator, NavigationContainer, type BottomTabBarProps } from 'nitro-ui-navigation'
import { useRootContext, View, type ViewRef, type ViewController } from 'nitro-ui-renderer'

const Tab = createBottomTabNavigator()
type Mode = 'native' | 'solid' | 'floating'
function sample() {
  const custom = createRef<ViewRef>()
  const screens = new Map<string, ViewController>()
  let navigation: BottomTabBarProps['navigation'] | undefined
  let container: ViewController | undefined
  function One() { screens.set('One', useRootContext()); return <View layout={{flex:1}}/> }
  function Two() { screens.set('Two', useRootContext()); return <View layout={{flex:1}}/> }
  function Three() { return <View layout={{flex:1}}/> }
  function Tabs({mode, extra}: {mode: Mode; extra: boolean}) {
    container = useRootContext()
    function bar(props: BottomTabBarProps) {
      navigation = props.navigation
      return <View ref={custom} layout={mode === 'floating' ? {position:'absolute',bottom:0,height:64,left:0,right:0} : {height:64}}/>
    }
    return <NavigationContainer><Tab.Navigator tabBar={mode === 'native' ? undefined : bar}><Tab.Screen name="One" component={One}/><Tab.Screen name="Two" component={Two}/>{extra && <Tab.Screen name="Three" component={Three}/>}</Tab.Navigator></NavigationContainer>
  }
  const deviations: string[] = []
  async function check(label:string, name:string) {
    await waitFor(() => expect(screens.get(name)?.view.getFrame().height).toBeGreaterThan(0))
    await new Promise<void>(resolve => setTimeout(resolve, 420))
    const vc = screens.get(name)
    if (vc === undefined || container === undefined) throw new Error('Missing screen')
    const outer = container.view.getFrameInWindow()
    const frame = vc.view.getFrameInWindow()
    const bar = custom.current?.getFrameInWindow()
    const bottom = vc.view.safeAreaInsets.bottom
    const windowBottom = container.view.safeAreaInsets.bottom
    const gap = (outer.y + outer.height) - (frame.y + frame.height)
    const message = `${label} ${name} height=${frame.height} parentHeight=${outer.height} gap=${gap} inset=${bottom} outerInset=${windowBottom} barY=${bar?.y}`
    console.log(message)
    if (bar !== undefined) {
      const expectedGap = label.includes('solid') ? bar.height : 0
      if (Math.abs(gap - expectedGap) > 1 || Math.abs(bottom - Math.max(0, windowBottom - expectedGap)) > 1) deviations.push(message)
    }
  }
  return {Tabs:Tabs, check:check, jump:(name:string) => navigation?.jumpTo(name), deviations:deviations, bar:custom}
}
it('native control, then toggle, switch route and change route list',async()=>{
  const probe = sample()
  const tree = await render(<probe.Tabs mode="native" extra={false}/>)
  await probe.check('initial native', 'One')
  await tree.rerender(<probe.Tabs mode="floating" extra={false}/>)
  await probe.check('floating', 'One')
  if (probe.bar.current !== null) {
    probe.jump('Two')
    await probe.check('floating switch', 'Two')
    await tree.rerender(<probe.Tabs mode="floating" extra={true}/>)
    await probe.check('floating add', 'Two')
    await tree.rerender(<probe.Tabs mode="solid" extra={false}/>)
    await probe.check('solid remove', 'Two')
    await tree.rerender(<probe.Tabs mode="native" extra={false}/>)
    await probe.check('native again', 'Two')
    expect(probe.bar.current).toBe(null)
  }
  expect(probe.deviations).toEqual([])
},12000)
for (const mode of ['solid','floating'] as const) {
  it(`initial ${mode}, change to native and back`, async()=>{
    const probe = sample()
    const tree = await render(<probe.Tabs mode={mode} extra={false}/>)
    await probe.check(`initial ${mode}`, 'One')
    await tree.rerender(<probe.Tabs mode="native" extra={false}/>)
    expect(probe.bar.current).toBe(null)
    await probe.check('reset to native', 'One')
    await tree.rerender(<probe.Tabs mode={mode} extra={false}/>)
    await probe.check(`restored ${mode}`, 'One')
    expect(probe.deviations).toEqual([])
  },10000)
}
