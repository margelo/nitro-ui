package com.margelo.nitro.navigation

import android.view.View
import android.view.ViewGroup
import android.widget.ScrollView
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import com.margelo.nitro.renderer.ViewState

private const val ANIMATED_VIEWPORTS = 2

internal fun findPoppableStack(screen: View): HybridNavigationStack? =
  findShown(screen) { view -> ((view.tag as? ViewState)?.owner as? HybridNavigationStack)?.takeIf { it.canPopToRoot } }

internal fun scrollToTop(screen: View) {
  val target = findShown(screen) { view ->
    view.takeIf { (it is ScrollView || it is RecyclerView) && it.canScrollVertically(-1) }
  }
  when (target) {
    is RecyclerView -> scrollToTop(target)
    is ScrollView -> scrollToTop(target)
    else -> Unit
  }
}

private fun <T : Any> findShown(root: View, select: (View) -> T?): T? {
  val queue = ArrayDeque<View>()
  queue.addLast(root)
  while (queue.isNotEmpty()) {
    val view = queue.removeFirst()
    if (!view.isShown) continue
    select(view)?.let { return it }
    if (view is ViewGroup) {
      for (index in view.childCount - 1 downTo 0) queue.addLast(view.getChildAt(index))
    }
  }
  return null
}

private fun scrollToTop(list: RecyclerView) {
  list.stopScroll()
  val layoutManager = list.layoutManager
  if (layoutManager is LinearLayoutManager) {
    val first = layoutManager.findFirstVisibleItemPosition()
    val last = layoutManager.findLastVisibleItemPosition()
    val jumpPosition = (last - first + 1) * ANIMATED_VIEWPORTS
    if (first != RecyclerView.NO_POSITION && first > jumpPosition) {
      // The jump applies in the next layout, so a smooth scroll started now would lose it.
      list.addOnLayoutChangeListener(object : View.OnLayoutChangeListener {
        override fun onLayoutChange(
          view: View, left: Int, top: Int, right: Int, bottom: Int,
          oldLeft: Int, oldTop: Int, oldRight: Int, oldBottom: Int,
        ) {
          list.removeOnLayoutChangeListener(this)
          list.smoothScrollToPosition(0)
        }
      })
      layoutManager.scrollToPositionWithOffset(jumpPosition, 0)
      return
    }
  }
  list.smoothScrollToPosition(0)
}

private fun scrollToTop(scrollView: ScrollView) {
  val jumpOffset = scrollView.height * ANIMATED_VIEWPORTS
  if (scrollView.scrollY > jumpOffset) scrollView.scrollTo(scrollView.scrollX, jumpOffset)
  scrollView.smoothScrollTo(scrollView.scrollX, 0)
}
