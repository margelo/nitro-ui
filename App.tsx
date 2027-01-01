import { useState, useMemo, useLayoutEffect } from 'react'
import { createBottomTabNavigator, NavigationContainer, type BottomTabBarProps } from 'nitro-ui-navigation'
import { Text, View, TapGestureRecognizer } from 'nitro-ui-renderer'
const Tab = createBottomTabNavigator()
function Button({label, press}: {label:string; press:()=>void}) {
  const tap=useMemo(()=>{const g=new TapGestureRecognizer();g.onTap=press;return g},[press])
  return <Text layout={{padding:18}} style={{background:'#dbeafe'}} color="#132238" gestureRecognizers={[tap]}>{label}</Text>
}
function First(){return <Text layout={{padding:30}} color="#132238">First panel</Text>}
function Seventh(){return <Text layout={{padding:30}} color="#132238">Seventh panel</Text>}
function Other(){return <Text layout={{padding:30}} color="#132238">Other panel</Text>}
function bar({navigation}:BottomTabBarProps){return <View layout={{paddingBottom:42}}><Button label="Open seventh" press={()=>navigation.jumpTo('Seven')}/></View>}
export function App({onReady}:{onReady:()=>void}) {
  useLayoutEffect(onReady,[onReady])
  const [more,setMore]=useState(false)
  return <View layout={{flex:1,paddingTop:70}} style={{background:'#ffffff'}}><Text color="#132238" layout={{padding:15}}>Navigator ready</Text><Button label="Expand tabs" press={()=>setMore(true)}/><NavigationContainer><Tab.Navigator tabBar={more?bar:undefined}><Tab.Screen name="One" component={First}/>{['Two','Three','Four','Five'].map(name=><Tab.Screen name={name} key={name} component={Other}/>)}{more && <Tab.Screen name="Six" component={Other}/>}{more && <Tab.Screen name="Seven" component={Seventh}/>}</Tab.Navigator></NavigationContainer></View>
}