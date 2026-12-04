package com.margelo.nitro.dev

object DevErrors {
  fun show(message: String, title: String) {
    // A report during loading would otherwise wait behind the loading animation.
    ReloadAnimation.hide()
    ErrorSheet.show(message, title)
  }

  fun showLoadError(message: String, title: String) {
    ReloadAnimation.hide()
    ErrorSheet.showLoadError(message, title)
  }

  fun showBuildError(message: String, title: String) {
    ReloadAnimation.hide()
    ErrorSheet.showBuildError(message, title)
  }
}
