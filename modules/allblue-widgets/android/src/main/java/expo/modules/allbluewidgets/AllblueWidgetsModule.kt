package expo.modules.allbluewidgets

import android.content.Context
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// 안드로이드 홈 화면 위젯 (2026-12-13): 앱(features/homeWidgets/sync.ts)이 8주치 일정 JSON을 넣으면 저장하고 놓인 위젯을 다시 그림.
// 위젯은 저장된 JSON으로 '오늘'을 스스로 계산해서 그림 (30분마다 · 크기를 바꿀 때 다시 그림)
class AllblueWidgetsModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw IllegalStateException("No context")

  override fun definition() = ModuleDefinition {
    Name("AllblueWidgets")

    Function("setData") { json: String ->
      WidgetStore.save(context, json)
      WidgetRender.updateAll(context)
    }
  }
}
