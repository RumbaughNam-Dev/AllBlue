package expo.modules.allbluewidgets

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.net.Uri
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.style.AbsoluteSizeSpan
import android.text.style.ForegroundColorSpan
import android.text.style.StyleSpan
import android.view.View
import android.widget.RemoteViews
import java.util.Calendar

// 위젯 화면 그리기 (RemoteViews). iOS 위젯(features/homeWidgets/*Widget.tsx)과 같은 색 · 구성
internal object WidgetRender {
  private val WHITE = Color.parseColor("#FFFFFF")
  private val DIM = Color.parseColor("#A8BFD6")
  private val CYAN = Color.parseColor("#00E5FF")
  private val NAVY = Color.parseColor("#0B2E55")
  private val SUN = Color.parseColor("#FF6B6B")
  private val SAT = Color.parseColor("#4DA8FF")
  private val REQUEST = Color.parseColor("#FFD166")
  private val WEEKDAYS = arrayOf("일", "월", "화", "수", "목", "금", "토")
  private const val KEEP_AFTER_MS = 30 * 60 * 1000L

  fun updateAll(context: Context) {
    val manager = AppWidgetManager.getInstance(context)
    manager.getAppWidgetIds(ComponentName(context, UpcomingWidgetProvider::class.java)).forEach {
      manager.updateAppWidget(it, upcoming(context, manager, it))
    }
    manager.getAppWidgetIds(ComponentName(context, CalendarWidgetProvider::class.java)).forEach {
      manager.updateAppWidget(it, calendar(context, manager, it))
    }
  }

  // 앱의 화면을 여는 딥링크 (allblue://…)
  private fun open(context: Context, url: String): PendingIntent {
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url))
      .setPackage(context.packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    return PendingIntent.getActivity(context, url.hashCode(), intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }

  // 'allblue' 로고: 'b'만 청록
  private fun logo(): CharSequence = SpannableStringBuilder("allblue").apply {
    setSpan(ForegroundColorSpan(CYAN), 3, 4, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
  }

  private fun alpha(color: Int, a: Float) = Color.argb((255 * a).toInt(), Color.red(color), Color.green(color), Color.blue(color))

  // ① 다가오는 일정: 4줄 (일정이 적으면 빈 줄은 자리만 차지)
  fun upcoming(context: Context, manager: AppWidgetManager, id: Int): RemoteViews {
    val views = RemoteViews(context.packageName, R.layout.allblue_widget_upcoming)
    views.setTextViewText(R.id.allblue_up_logo, logo())
    views.setOnClickPendingIntent(R.id.allblue_up_root, open(context, "allblue://"))
    views.removeAllViews(R.id.allblue_up_rows)

    val data = WidgetStore.load(context)
    val now = System.currentTimeMillis()
    val items = data?.upcoming.orEmpty().filter { it.start + KEEP_AFTER_MS > now }.take(4)
    val message = when {
      data == null || !data.loggedIn -> "로그인하면 일정이 보여요"
      items.isEmpty() -> "다가오는 일정이 없어요"
      else -> null
    }
    views.setViewVisibility(R.id.allblue_up_empty, if (message != null) View.VISIBLE else View.GONE)
    views.setViewVisibility(R.id.allblue_up_rows, if (message != null) View.GONE else View.VISIBLE)
    if (message != null) {
      views.setTextViewText(R.id.allblue_up_empty, message)
      return views
    }

    val today = WidgetStore.localEpochDay(now)
    for (i in 0 until 4) {
      val row = RemoteViews(context.packageName, R.layout.allblue_widget_upcoming_row)
      val item = items.getOrNull(i)
      if (item == null) {
        row.setViewVisibility(R.id.allblue_up_row, View.INVISIBLE)
      } else {
        val day = WidgetStore.localEpochDay(item.start)
        val diff = day - today
        val c = Calendar.getInstance().apply { timeInMillis = item.start }
        val dateLabel = when (diff) {
          0L -> "오늘"
          1L -> "내일"
          else -> "${c.get(Calendar.MONTH) + 1}/${c.get(Calendar.DAY_OF_MONTH)}(${WEEKDAYS[c.get(Calendar.DAY_OF_WEEK) - 1]})"
        }
        val h = c.get(Calendar.HOUR_OF_DAY)
        val timeLabel = "${if (h < 12) "오전" else "오후"} ${if (h % 12 == 0) 12 else h % 12}:${"%02d".format(c.get(Calendar.MINUTE))}"
        val title = SpannableStringBuilder(item.title).apply {
          setSpan(StyleSpan(Typeface.BOLD), 0, length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
          if (item.place.isNotBlank()) {
            val from = length
            append("  ${item.place}")
            setSpan(ForegroundColorSpan(DIM), from, length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
            setSpan(AbsoluteSizeSpan(12, true), from, length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
          }
        }
        row.setInt(R.id.allblue_up_bar, "setColorFilter", item.color)
        row.setTextViewText(R.id.allblue_up_date, dateLabel)
        row.setTextColor(R.id.allblue_up_date, if (diff == 0L) CYAN else DIM)
        row.setTextViewText(R.id.allblue_up_title, title)
        row.setTextViewText(R.id.allblue_up_time, timeLabel)
        row.setOnClickPendingIntent(R.id.allblue_up_row, open(context, "allblue://schedule-detail?id=${item.id}"))
      }
      views.addView(R.id.allblue_up_rows, row)
    }
    return views
  }

  // ② 5주 캘린더: 지난주 일요일부터 5주. 칸마다 보이는 일정 줄 수는 위젯 높이에 맞춤 (늘리면 많이 보임)
  fun calendar(context: Context, manager: AppWidgetManager, id: Int): RemoteViews {
    val views = RemoteViews(context.packageName, R.layout.allblue_widget_calendar)
    views.setTextViewText(R.id.allblue_cal_logo, logo())
    views.setOnClickPendingIntent(R.id.allblue_cal_root, open(context, "allblue://calendar"))
    views.removeAllViews(R.id.allblue_cal_weeks)

    val data = WidgetStore.load(context)
    val loggedIn = data?.loggedIn == true
    views.setViewVisibility(R.id.allblue_cal_notice, if (loggedIn) View.GONE else View.VISIBLE)

    val now = System.currentTimeMillis()
    val today = WidgetStore.localEpochDay(now)
    val todayDate = WidgetStore.dateOf(today)
    views.setTextViewText(R.id.allblue_cal_month, "${todayDate[0]}년 ${todayDate[1]}월")
    val first = today - todayDate[3] - 7 // 지난주 일요일

    // 세로(dp): 위아래 여백 22 + 머리 18 + 요일 22 = 62, 남은 높이를 5주로 나눔. 칸 안: 날짜 17 + 일정 한 줄 13
    val options = manager.getAppWidgetOptions(id)
    val height = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0).takeIf { it > 0 } ?: 420
    val rowHeight = (height - 62) / 5f - 1
    val lines = ((rowHeight - 3 - 17) / 13f).toInt().coerceIn(0, 12)

    for (w in 0 until 5) {
      val week = RemoteViews(context.packageName, R.layout.allblue_widget_calendar_week)
      if (w == 1) week.setInt(R.id.allblue_cal_week, "setBackgroundResource", R.drawable.allblue_widget_week)
      for (col in 0 until 7) {
        val day = first + w * 7 + col
        val date = WidgetStore.dateOf(day)
        val past = day < today
        val fade = if (past) 0.45f else 1f
        val cell = RemoteViews(context.packageName, R.layout.allblue_widget_calendar_cell)
        val label = if (date[2] == 1 || day == first) "${date[1]}/${date[2]}" else "${date[2]}"
        cell.setTextViewText(R.id.allblue_cal_day, label)
        if (day == today) {
          cell.setInt(R.id.allblue_cal_day, "setBackgroundResource", R.drawable.allblue_widget_today)
          cell.setTextColor(R.id.allblue_cal_day, NAVY)
        } else {
          cell.setTextColor(R.id.allblue_cal_day, alpha(if (col == 0) SUN else if (col == 6) SAT else WHITE, fade))
        }

        val idx = (day - (data?.startEpochDay ?: 0L)).toInt()
        val events = if (loggedIn) data!!.days.getOrNull(idx).orEmpty() else emptyList()
        val shown = if (events.size > lines) (lines - 1).coerceAtLeast(0) else events.size
        cell.removeAllViews(R.id.allblue_cal_events)
        for (e in events.take(shown)) {
          val line = RemoteViews(context.packageName, R.layout.allblue_widget_calendar_event)
          val text = SpannableStringBuilder("▍").apply {
            setSpan(ForegroundColorSpan(alpha(e.color, fade)), 0, 1, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
            val from = length
            append(e.title)
            setSpan(ForegroundColorSpan(alpha(if (e.requested) REQUEST else WHITE, fade)), from, length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
            if (e.requested) setSpan(StyleSpan(Typeface.BOLD), from, length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
          }
          line.setTextViewText(R.id.allblue_cal_event, text)
          cell.addView(R.id.allblue_cal_events, line)
        }
        if (events.size > shown && lines > 0) {
          val more = RemoteViews(context.packageName, R.layout.allblue_widget_calendar_event)
          more.setTextViewText(R.id.allblue_cal_event, "+${events.size - shown}")
          more.setTextColor(R.id.allblue_cal_event, alpha(DIM, fade))
          cell.addView(R.id.allblue_cal_events, more)
        } else if (lines == 0 && events.isNotEmpty()) {
          // 아주 작게 줄였을 때: 날짜 옆에 점 하나
          cell.setTextViewText(R.id.allblue_cal_day, SpannableStringBuilder(label).apply {
            val from = length
            append(" •")
            setSpan(ForegroundColorSpan(events[0].color), from, length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
          })
        }
        val y = date[0]; val m = "%02d".format(date[1]); val d = "%02d".format(date[2])
        cell.setOnClickPendingIntent(R.id.allblue_cal_cell, open(context, "allblue://schedule-daily?date=$y-$m-$d&filter=mine"))
        week.addView(R.id.allblue_cal_week, cell)
      }
      views.addView(R.id.allblue_cal_weeks, week)
    }
    return views
  }
}
