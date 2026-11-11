package com.margelo.reactnitro.example

import android.os.Bundle
import com.margelo.reactnitro.runtime.NitroActivity

class MainActivity : NitroActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    setTheme(R.style.ReactNitroExampleTheme)
    super.onCreate(savedInstanceState)
  }
}
