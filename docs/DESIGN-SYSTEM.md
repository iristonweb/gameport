# GAMEPORT - Design System (действующие параметры)

## Палитра (НЕ расширять)
Base: #0D1110 (глубокий чёрный). Brand/accent: #FF6A00 (оранжевый, как PORT в шапке). Status-online: зелёный ТОЛЬКО как семантика (точки/бейджи ONLINE). Текст: #FFFFFF / #9AA3AF / #6B7268. Поверхности: #121214 / #17171A.

## Аудит вхождений (src+app, на 1378d60)
#C9F24D=42 (acid-lime, legacy) | #0E2A1F=67 (forest, legacy) | #F2F1EA=57 (paper, legacy) | #FF6A00=150 (brand) | #F59E0B=32 (amber) | #10B981=79 (emerald) | #34D399=51 (emerald-light).

## Ролевая карта для I1 (НЕ слепой replace)
#F2F1EA (paper-фон) -> #12171A/#17171A surface; #0E2A1F (forest-фон/кнопка) -> #17171A surface или #FF6A00 если это CTA; #C9F24D (acid-акцент/текст) -> #FF6A00; #F59E0B/#10B981/#34D399 -> #FF6A00 КОГДА это бренд/акцент/прогресс, НО оставить зелёным КОГДА это статус online (строки с ONLINE/online/isOnline/status). Hover обязан отличаться от базы (#FF8533). Текст на оранжевом = #0D1110 (контраст).

## Типографика/компоненты
Display: Unbounded; body: Manrope; mono: для IP/портов. Единые карточки/радиусы/отступы/кнопки/hover/focus-ring (#FF6A00). Hero-арт /hero-survival.png сохранить.

## Запрет
Не вводить новые hue вне палитры; не красить статус-online в оранжевый; не делать глобальный replace цвета без ролевой проверки.
