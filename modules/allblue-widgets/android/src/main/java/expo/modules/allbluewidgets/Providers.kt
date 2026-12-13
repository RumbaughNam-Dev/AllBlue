package expo.modules.allbluewidgets

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.os.Bundle

// 홈 화면 위젯 ① 다가오는 일정 (기본 4×2)
class UpcomingWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    ids.forEach { manager.updateAppWidget(it, WidgetRender.upcoming(context, manager, it)) }
  }

  override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle) {
    manager.updateAppWidget(id, WidgetRender.upcoming(context, manager, id))
  }
}

// 홈 화면 위젯 ② 5주 캘린더 (기본 4×5) — 크기를 바꾸면 칸마다 보이는 일정 줄 수가 바뀜
class CalendarWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    ids.forEach { manager.updateAppWidget(it, WidgetRender.calendar(context, manager, it)) }
  }

  override fun onAppWidgetOptionsChanged(context: Context, manager: AppWidgetManager, id: Int, options: Bundle) {
    manager.updateAppWidget(id, WidgetRender.calendar(context, manager, id))
  }
}
