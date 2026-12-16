package android.view

import android.content.res.Resources

open class View {
  val resources: Resources = Resources()
  var paddingLeft = 0
    private set
  var paddingTop = 0
    private set
  var paddingRight = 0
    private set
  var paddingBottom = 0
    private set
  var measuredWidth = 0
    private set
  var measuredHeight = 0
    private set

  fun setPadding(l: Int, t: Int, r: Int, b: Int) {
    paddingLeft = l
    paddingTop = t
    paddingRight = r
    paddingBottom = b
  }

  fun measure(w: Int, h: Int) {
    onMeasure(w, h)
  }

  protected open fun onMeasure(w: Int, h: Int) {
    setMeasuredDimension(0, 0)
  }

  protected fun setMeasuredDimension(w: Int, h: Int) {
    measuredWidth = w
    measuredHeight = h
  }

  object MeasureSpec {
    const val UNSPECIFIED = 0
    const val EXACTLY = 0x40000000
    const val AT_MOST = Int.MIN_VALUE
    fun makeMeasureSpec(size: Int, mode: Int): Int = (size and 0x3fffffff) or mode
    fun getSize(spec: Int): Int = spec and 0x3fffffff
    fun getMode(spec: Int): Int = spec and -0x40000000
  }
}
