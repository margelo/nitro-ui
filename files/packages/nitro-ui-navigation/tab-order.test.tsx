import { expect, test } from 'bun:test'
import { createNavigatorFactory, useNavigationBuilder, BaseNavigationContainer } from '@react-navigation/core'
import { TabRouter } from '@react-navigation/routers'
import { mount, View, FakeView } from '../nitro-ui-renderer/test/listHarness'
import { registerView } from '../nitro-ui-renderer/src/ViewRegistry'
import { viewPropsSetters } from '../nitro-ui-renderer/src/ViewPropSetters'
const events:string[] = []
// Use the renderer test fixture's ordinary views. Record the children present at each prop write.
const Host = registerView('OrderTrace', () => new FakeView('parent'), {
  ...viewPropsSetters,
  tabBarHidden: (parent: FakeView, hidden:boolean) => {events.push(`tabBarHidden=${hidden} with ${parent.children.length} children`)}
})
function Fixture({tabBar, ...props}) {
  const {state,render} = useNavigationBuilder(TabRouter,props)
  const bar = tabBar?.()
  events.push(`render ${state.routes.length} routes, custom=${!!bar}`)
  return render(<View><Host tabBarHidden={!!bar}>{state.routes.map(route=><View key={route.key}/>)}</Host>{bar}</View>)
}
function Home(){return <View/>}
const Tab=createNavigatorFactory(Fixture)()
function tree(n:number,custom:boolean){return <BaseNavigationContainer><Tab.Navigator tabBar={custom?Home:undefined}>{['One','Two','Three','Four','Five','Six','Seven'].slice(0,n).map(name=><Tab.Screen name={name} key={name} component={Home}/>)}</Tab.Navigator></BaseNavigationContainer>}
test('record prop timing at mount, same-update expansion and split updates',()=>{
  const renderer=mount()
  renderer.render(tree(5,false)); events.push('expand and hide')
  renderer.render(tree(7,true));events.push('shrink and show')
  renderer.render(tree(5,false));events.push('hide then expand')
  renderer.render(tree(5,true));renderer.render(tree(7,true));renderer.unmount()
  events.push('cold mount');const second=mount();second.render(tree(7,true));second.unmount()
  console.log(events.join('\n'))
  expect(events.some(value=>value.startsWith('render 7 routes, custom=true'))).toBe(true)
})
