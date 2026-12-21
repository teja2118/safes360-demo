/** Shown on the website and in the app. Each entry is a title [mk, en] and a text [mk, en]. */
type Entry = [[string, string], [string, string]];
export const PRIVACY: Entry[] = [
  [['Само семејството ја гледа локацијата', 'Only the family sees the location'], ['Локацијата, рутите и пулсот се достапни само од сметката на родителот. Јавната веб-страница никогаш не прикажува податоци на вистинско дете.', 'Location, routes and pulse are available only from the parent’s account. The public website never shows data about a real child.']],
  [['Администраторите немаат пристап', 'Administrators have no access'], ['Персоналот гледа статус на уреди и сметки, но не и локација или пулс. Името на детето го гледа само ако родителот тоа го дозволи, а секој преглед се запишува.', 'Staff see device and account status, but never location or pulse. They see a child’s name only if the parent allows it, and every view is logged.']],
  [['Согласност од родител', 'Parental consent'], ['При регистрација, родителот или старателот дава посебна согласност за податоците на детето.', 'At registration, the parent or guardian gives separate consent for the child’s data.']],
  [['Вие одлучувате колку долго', 'You decide for how long'], ['Историјата се чува 30 дена, или колку што ќе изберете: од 7 дена до една година. Потоа се брише автоматски.', 'History is kept for 30 days, or as long as you choose: from 7 days to one year. Then it is deleted automatically.']],
  [['Преземање и бришење', 'Download and delete'], ['Во „Поставки“ можете да ги преземете сите податоци, да ја избришете историјата или целата сметка.', 'In Settings you can download all data, delete the history or delete the whole account.']],
  [['Проверени уреди', 'Verified devices'], ['Секој чевел има свој таен клуч. Податоци од непознат уред не се прифаќаат, а симулираните податоци се чуваат одвоено.', 'Each shoe has its own secret key. Data from unknown devices is rejected, and simulated data is kept separate.']],
  [['Заштитена сметка', 'Protected account'], ['Лозинките се чуваат само како криптографски хеш. Бројот на обиди за најава е ограничен.', 'Passwords are stored only as a cryptographic hash. Login attempts are limited.']],
  [['Услуги за мапи', 'Map services'], ['Кога пребарувате адреса, барате рута или се прикажува име на улица, тие координати или текст се испраќаат до услугата за мапи (OpenStreetMap или Google), без име на детето или сметката.', 'When you search an address, request a route or see a street name, those coordinates or text go to the map service (OpenStreetMap or Google), without the child’s or account’s name.']],
];
export const TERMS: Entry[] = [
  [['Прототип', 'Prototype'], ['SafeS 360° е софтверски прототип за демонстрација. Физичкиот производ е во развој.', 'SafeS 360° is a software prototype for demonstration. The physical product is in development.']],
  [['Не е замена за надзор', 'Not a replacement for supervision'], ['Платформата помага, но не го заменува надзорот од возрасен. Во итен случај јавете се на 112.', 'The platform helps, but does not replace adult supervision. In an emergency, call 112.']],
  [['Точност', 'Accuracy'], ['GPS позициите можат да доцнат или да бидат непрецизни, особено во затворен простор.', 'GPS positions can be late or inaccurate, especially indoors.']],
  [['Не е медицински уред', 'Not a medical device'], ['Податоците за пулс се за добросостојба и не смеат да се користат за дијагноза или лекување.', 'Pulse data is for wellness and must not be used for diagnosis or treatment.']],
  [['Дозволена употреба', 'Permitted use'], ['Следете само дете за кое сте родител или старател. Следење на други лица не е дозволено.', 'Track only a child for whom you are the parent or guardian. Tracking other people is not allowed.']],
];
