import {View, div} from "gpui-kit";
import {appHome, exec, focused, nextCommand, notify, panes, props, spaces} from "herdr";

export default class Rectangle extends View {
  init(_props, cx) {
    if (props()?.part !== "keys") return;
    cx.spawn(async () => {
      for (;;) {
        const command = await nextCommand();
        const split = command.indexOf(":");
        const mode = split < 0 ? command : command.slice(0, split);
        const here = focused();
        const pane = split < 0 ? here?.pane : command.slice(split + 1);
        const space = spaces().find(s => s.id === here?.space);
        let error;
        if (!here?.pane || here.shown || space?.machine !== null ||
            !panes().some(p => p.tab === here.tab && p.pane === pane && p.terminal)) {
          error = "이 Mac의 탭에서 터미널을 선택해 주세요.";
        } else if (space.tabs.find(t => t.id === here.tab)?.zoomed) {
          error = "⌘⇧Enter로 최대화를 해제해 주세요.";
        } else {
          try {
            const viewport = globalThis.window?.viewport_size?.();
            const aspect = viewport?.width > 0 && viewport.height > 0 ? viewport.width / viewport.height : 16 / 9;
            const result = await exec("python3", [
              appHome() + "/mods/rectangle/rectangle.py", mode, here.tab, pane, String(aspect),
            ], {timeout: 10000});
            if (result.code !== 0) error = result.stdout.trim() || "배치를 적용하지 못했어요.";
          } catch {
            error = "Rectangle 실행에 실패했어요. Python과 hc를 확인해 주세요.";
          }
        }
        if (error) notify({title: "Rectangle", body: error, level: "warning"});
      }
    });
  }

  render() { return div(); }
}
