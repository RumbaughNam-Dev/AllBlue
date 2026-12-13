package expo.modules.allbluewidgets

import android.content.Context
import android.graphics.Color
import org.json.JSONObject
import java.util.Calendar
import java.util.TimeZone

internal data class Upcoming(val id: Int, val title: String, val start: Long, val place: String, val color: Int)
internal data class DayEvent(val title: String, val color: Int, val requested: Boolean)
internal class WidgetData(
  val loggedIn: Boolean,
  val startEpochDay: Long, // days[0]의 날짜
  val days: List<List<DayEvent>>,
  val upcoming: List<Upcoming>
)

// features/homeWidgets/types.ts의 HomeWidgetData (JSON)
internal object WidgetStore {
  private const val PREFS = "allblue_widgets"
  private const val KEY = "data"

  fun save(context: Context, json: String) {
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, json).apply()
  }

  fun load(context: Context): WidgetData? {
    val json = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null) ?: return null
    return try {
      val o = JSONObject(json)
      val parts = o.optString("start", "2000-01-01").split("-").map { it.toInt() }
      val daysJson = o.optJSONArray("days")
      val days = (0 until (daysJson?.length() ?: 0)).map { i ->
        val arr = daysJson!!.optJSONArray(i)
        (0 until (arr?.length() ?: 0)).map { j ->
          val e = arr!!.getJSONObject(j)
          DayEvent(e.optString("t"), parseColor(e.optString("c")), e.optInt("r", 0) == 1)
        }
      }
      val upJson = o.optJSONArray("upcoming")
      val upcoming = (0 until (upJson?.length() ?: 0)).map { i ->
        val u = upJson!!.getJSONObject(i)
        Upcoming(u.optInt("id"), u.optString("title"), u.optLong("start"), u.optString("place"), parseColor(u.optString("color")))
      }
      WidgetData(o.optBoolean("loggedIn", false), epochDay(parts[0], parts[1], parts[2]), days, upcoming)
    } catch (e: Exception) {
      null
    }
  }

  fun parseColor(value: String): Int = try { Color.parseColor(value) } catch (e: Exception) { Color.parseColor("#00E5FF") }

  // 달력 날짜 → 1970-01-01부터 며칠째 (시간대 영향 없이 날짜만 비교)
  fun epochDay(year: Int, month: Int, day: Int): Long {
    val c = Calendar.getInstance(TimeZone.getTimeZone("UTC"))
    c.clear()
    c.set(year, month - 1, day)
    return c.timeInMillis / 86_400_000L
  }

  // 기기 시간의 그 순간이 속한 날짜
  fun localEpochDay(millis: Long): Long {
    val c = Calendar.getInstance()
    c.timeInMillis = millis
    return epochDay(c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH))
  }

  // epochDay → [년, 월(1~12), 일, 요일(0=일)]
  fun dateOf(epochDay: Long): IntArray {
    val c = Calendar.getInstance(TimeZone.getTimeZone("UTC"))
    c.timeInMillis = epochDay * 86_400_000L
    return intArrayOf(c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH), c.get(Calendar.DAY_OF_WEEK) - 1)
  }
}
