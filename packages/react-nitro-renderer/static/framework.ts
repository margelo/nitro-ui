import 'react-nitro-runtime'
import * as React from 'react'
import * as JSX from 'react/jsx-runtime'
import * as Reconciler from 'react-reconciler'
import * as Constants from 'react-reconciler/constants'
import * as Renderer from '../src'
import * as Nitro from 'nitro-modules'
import * as Networking from '../../react-nitro-networking/src'

// One module instance is shared by the native framework and dynamic app.
;(globalThis as any).__nitroFramework = {
  modules: {
    react: React,
    'react/jsx-runtime': JSX,
    'react-reconciler': Reconciler,
    'react-reconciler/constants': Constants,
    'react-nitro-renderer': Renderer,
    'react-nitro-runtime': {},
    'nitro-modules': Nitro,
    'react-nitro-networking': Networking,
  },
}
