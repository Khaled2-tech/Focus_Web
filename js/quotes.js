/* ============================================================
   Focus — Quotes (اقتباسات)
   Same behaviour as Flocus "Quotes":
   • a new quote every 12 hours (at 12:00 AM and 12:00 PM local time)
   • Home shows a quote from the chosen category
   • Focus mode always shows a Motivational quote
   • changing the category picks a new quote right away (fade)
   • switches to show / hide quotes in Home and Focus mode
   Arabic adaptations of the Flocus quote library (144 quotes).
   ============================================================ */

const FOCUS_QUOTE_TAGS = [
  { id: 'All', name: 'كل الاقتباسات' },
  { id: 'Motivational', name: 'تحفيزية' },
  { id: 'Inspirational', name: 'ملهمة' },
  { id: 'Self Care', name: 'العناية بالنفس' },
  { id: 'Gratitude', name: 'الامتنان' }
];

const FOCUS_QUOTES = [
  { c: "ابدأ حتى لو لم تشعر أنك مستعد", t: "Motivational" },
  { c: "خمس دقائق تُحسب. ابدأ بها", t: "Motivational" },
  { c: "المُنجَز أفضل من المثالي", t: "Motivational" },
  { c: "أصعب خطوة هي فتح الكتاب", t: "Motivational" },
  { c: "لا تحتاج وقتًا أطول، تحتاج أن تبدأ", t: "Motivational" },
  { c: "الخطوات الصغيرة تقرّبك أيضًا", t: "Motivational" },
  { c: "افعل الخطوة الصحيحة التالية فقط", t: "Motivational" },
  { c: "اجعل أول خطوة سهلة لدرجة لا تُرفض", t: "Motivational" },
  { c: "الاندفاع يبدأ بمهمة واحدة", t: "Motivational" },
  { c: "احضر الآن، وعدّل لاحقًا", t: "Motivational" },
  { c: "اختر شيئًا واحدًا وامنحه كل انتباهك", t: "Motivational" },
  { c: "التقدّم أهدأ مما تتخيل", t: "Motivational" },
  { c: "مسودة فوضوية خير من خطة مثالية", t: "Motivational" },
  { c: "نسختك القادمة تعتمد على هذه الساعة", t: "Motivational" },
  { c: "أنهِ شيئًا قبل أن تبدأ غيره", t: "Motivational" },
  { c: "الصعب يلين بمجرد أن تبدأ", t: "Motivational" },
  { c: "تستطيع فعل أي شيء لمدة 25 دقيقة", t: "Motivational" },
  { c: "التركيز مهارة، تمرّن عليها اليوم", t: "Motivational" },
  { c: "رتّب مكتبك يترتّب ذهنك", t: "Motivational" },
  { c: "هاتفك يستطيع الانتظار", t: "Motivational" },
  { c: "كن عنيدًا في هدفك، مرنًا في طريقك", t: "Motivational" },
  { c: "جهد اليوم سبقُك في الغد", t: "Motivational" },
  { c: "لا تنتظر الحماس، سيأتي حين تبدأ", t: "Motivational" },
  { c: "بسّطها، ثم أنجزها", t: "Motivational" },
  { c: "الاستمرار يغلب الاندفاع", t: "Motivational" },
  { c: "ساعة تركيز تهزم يومًا من التشتت", t: "Motivational" },
  { c: "ابدأ بشكل سيئ، وتحسّن مع الوقت", t: "Motivational" },
  { c: "العمل الجيد يحتاج وقتًا، فامنحه إياه", t: "Motivational" },
  { c: "اسأل نفسك ما الأهم، وابدأ به", t: "Motivational" },
  { c: "لقد تجاوزت أصعب من هذا من قبل", t: "Motivational" },
  { c: "العمل نفسه هو الطريق المختصر", t: "Motivational" },
  { c: "تصفّح أقل، إنجاز أكثر", t: "Motivational" },
  { c: "حافظ على سلسلة أيامك", t: "Motivational" },
  { c: "ابدأ بالجزء الذي تتهرّب منه", t: "Motivational" },
  { c: "اسعَ للثبات، لا للكمال", t: "Motivational" },
  { c: "القليل كل يوم يصنع الكثير", t: "Motivational" },
  { c: "اجعل لليوم قيمة ولو صغيرة", t: "Motivational" },
  { c: "إن كانت تأخذ دقيقتين، فأنجزها الآن", t: "Motivational" },
  { c: "المنظر يصبح أجمل كلما صعدت", t: "Inspirational" },
  { c: "ما تفعله يوميًا يصنع من تكون", t: "Inspirational" },
  { c: "الفضول بداية جيدة دائمًا", t: "Inspirational" },
  { c: "أنت أبعد مما تظن في الطريق", t: "Inspirational" },
  { c: "كل شيء عظيم كان فكرة صغيرة يومًا", t: "Inspirational" },
  { c: "النمو يبدو مزعجًا في بدايته", t: "Inspirational" },
  { c: "سرعتك الخاصة تقدّمٌ أيضًا", t: "Inspirational" },
  { c: "تعلّم شيء جديد ليس وقتًا ضائعًا أبدًا", t: "Inspirational" },
  { c: "ما تبذله الآن سيعود إليك", t: "Inspirational" },
  { c: "الأهداف الكبيرة خطوات صغيرة متتالية", t: "Inspirational" },
  { c: "دع عملك يتحدث عنك", t: "Inspirational" },
  { c: "مستقبلك يُبنى في اللحظات العادية", t: "Inspirational" },
  { c: "لا يوجد وقت خاطئ لبداية جديدة", t: "Inspirational" },
  { c: "اعمل شيئًا تفخر بأن تُريه لأحد", t: "Inspirational" },
  { c: "الانتصارات الصغيرة انتصارات أيضًا", t: "Inspirational" },
  { c: "أيام للزرع، وأيام للحصاد", t: "Inspirational" },
  { c: "أفسح المجال لما يهمّ حقًا", t: "Inspirational" },
  { c: "أنت من يقرّر عنوان يومك", t: "Inspirational" },
  { c: "كن ممن يُكملون ما يبدؤون", t: "Inspirational" },
  { c: "الصبر والجهد فريق رائع", t: "Inspirational" },
  { c: "أفضل الأفكار تأتي لمن يحضر", t: "Inspirational" },
  { c: "الأخطاء تعني أنك تحاول", t: "Inspirational" },
  { c: "الجهد يتراكم ويتضاعف", t: "Inspirational" },
  { c: "ابقَ فضوليًا ومنفتحًا", t: "Inspirational" },
  { c: "كل صفحة تقرؤها خطوة للأمام", t: "Inspirational" },
  { c: "الأشياء الجميلة تنمو ببطء", t: "Inspirational" },
  { c: "لست مضطرًا لرؤية الطريق كله لتخطو الخطوة التالية", t: "Inspirational" },
  { c: "عملك مهم حتى لو لم يرَه أحد", t: "Inspirational" },
  { c: "أفضل ما لديك يختلف من يوم لآخر", t: "Inspirational" },
  { c: "ابدأ من حيث أنت، بما لديك", t: "Inspirational" },
  { c: "الهدف ليس الانشغال، بل المعنى", t: "Inspirational" },
  { c: "شيئًا فشيئًا يكتمل كل شيء", t: "Inspirational" },
  { c: "أنت تبني شيئًا، حتى في الأيام البطيئة", t: "Inspirational" },
  { c: "الأفكار كثيرة، لكن الالتزام نادر", t: "Inspirational" },
  { c: "اليوم يوم جيد للتقدّم", t: "Inspirational" },
  { c: "ركّز على ما تستطيع التحكم فيه", t: "Inspirational" },
  { c: "العادات الصغيرة تصنع تغييرًا كبيرًا", t: "Inspirational" },
  { c: "ما تتمرّن عليه ينمو", t: "Inspirational" },
  { c: "الراحة جزء من العمل", t: "Self Care" },
  { c: "خذ نفسًا عميقًا قبل أن تبدأ", t: "Self Care" },
  { c: "اشرب قليلًا من الماء", t: "Self Care" },
  { c: "من حقك أن تأخذ استراحة", t: "Self Care" },
  { c: "تمدّد قليلًا، ثم عُد من جديد", t: "Self Care" },
  { c: "كن لطيفًا مع نفسك اليوم", t: "Self Care" },
  { c: "الراحة ليست شيئًا عليك أن تستحقه", t: "Self Care" },
  { c: "التقدّم البطيء يبقى تقدّمًا", t: "Self Care" },
  { c: "لا بأس أن تبدأ صغيرًا", t: "Self Care" },
  { c: "ابتعد قليلًا، سيبقى العمل حين تعود", t: "Self Care" },
  { c: "قيمتك لا تُقاس بعدد المهام", t: "Self Care" },
  { c: "اطمئن على نفسك", t: "Self Care" },
  { c: "أرخِ فكّك، وأنزل كتفيك", t: "Self Care" },
  { c: "الاستراحة تجعل الجلسة القادمة أفضل", t: "Self Care" },
  { c: "مشية قصيرة قد تعيد ضبط كل شيء", t: "Self Care" },
  { c: "ما فعلته اليوم يكفي", t: "Self Care" },
  { c: "ترفّق بنفسك", t: "Self Care" },
  { c: "التعب إشارة، وليس فشلًا", t: "Self Care" },
  { c: "لا بأس أن تغيّر الخطة", t: "Self Care" },
  { c: "احمِ طاقتك", t: "Self Care" },
  { c: "في بعض الأيام، مجرد الحضور هو الإنجاز", t: "Self Care" },
  { c: "تناول شيئًا مفيدًا", t: "Self Care" },
  { c: "أبعد عينيك عن الشاشة لدقيقة", t: "Self Care" },
  { c: "النوم إنتاجية أيضًا", t: "Self Care" },
  { c: "ليس كل يوم يجب أن يكون عظيمًا", t: "Self Care" },
  { c: "امنح نفسك التقدير على المحاولة", t: "Self Care" },
  { c: "شهيق لأربع، وزفير لست", t: "Self Care" },
  { c: "تستطيع دائمًا أن تحاول غدًا", t: "Self Care" },
  { c: "التقدّم قبل الضغط", t: "Self Care" },
  { c: "لا بأس أن تطلب المساعدة", t: "Self Care" },
  { c: "اصنع مساحة للهدوء", t: "Self Care" },
  { c: "اعتنِ بالشخص الذي يقوم بالعمل", t: "Self Care" },
  { c: "توقّف. أعد الضبط. واصل.", t: "Self Care" },
  { c: "كن صبورًا مع نفسك", t: "Self Care" },
  { c: "أنصت لما يحتاجه جسدك", t: "Self Care" },
  { c: "أن تقول \"اكتفيت لليوم\" نهاية جيدة", t: "Self Care" },
  { c: "المقارنة تسرق تركيزك، اركض سباقك أنت", t: "Self Care" },
  { c: "ارتح جيدًا، تعمل جيدًا", t: "Self Care" },
  { c: "أنت أفضل مما تظن", t: "Self Care" },
  { c: "اللطف قوة أيضًا", t: "Self Care" },
  { c: "لاحظ شيئًا جميلًا واحدًا اليوم", t: "Gratitude" },
  { c: "افرح بفرصة أن تتعلّم", t: "Gratitude" },
  { c: "اللحظات الصغيرة تصنع يومًا جميلًا", t: "Gratitude" },
  { c: "اشكر نفسك لأنك حضرت", t: "Gratitude" },
  { c: "في كل يوم شيء جميل", t: "Gratitude" },
  { c: "قدّر المسافة التي قطعتها", t: "Gratitude" },
  { c: "استمتع بالتفاصيل الصغيرة", t: "Gratitude" },
  { c: "كوب قهوة جيد يستحق الاحتفال", t: "Gratitude" },
  { c: "اليوم صفحة جديدة", t: "Gratitude" },
  { c: "ممتن لوقت هادئ أركّز فيه", t: "Gratitude" },
  { c: "ابحث عن الجمال في العادي", t: "Gratitude" },
  { c: "احتفل بإنجازاتك، حتى الصغيرة منها", t: "Gratitude" },
  { c: "كن ممتنًا لمن يقفون بجانبك", t: "Gratitude" },
  { c: "كل يوم يحمل شيئًا يستحق الانتباه", t: "Gratitude" },
  { c: "قدّر التقدّم، لا النتيجة فقط", t: "Gratitude" },
  { c: "بعض الأيام بسيطة، وهذا يكفي", t: "Gratitude" },
  { c: "انظر حولك، هناك شيء جميل هنا", t: "Gratitude" },
  { c: "لاحظ ما يسير على ما يرام", t: "Gratitude" },
  { c: "العمل الجيد يمنحك شعورًا جيدًا", t: "Gratitude" },
  { c: "ممتن لفرصة أخرى للمحاولة", t: "Gratitude" },
  { c: "استمتع بالطريق وأنت تعمل", t: "Gratitude" },
  { c: "اشكر نسختك التي بدأت", t: "Gratitude" },
  { c: "تذوّق لحظة إنهائك لشيء ما", t: "Gratitude" },
  { c: "استمتع بمكانك وأنت في الطريق", t: "Gratitude" },
  { c: "ساعة هادئة تساوي الكثير", t: "Gratitude" },
  { c: "افرح بكل ما يجعل عملك أسهل", t: "Gratitude" },
  { c: "خذ لحظة لتستمتع بما أنجزته", t: "Gratitude" },
  { c: "كل مهمة منتهية تستحق الفرح", t: "Gratitude" }
];

class FocusQuotes {
  constructor() {
    this.el = document.getElementById('quote');
    this.settings = {
      tags: localStorage.getItem('quote_tags') || 'All',
      showHome: localStorage.getItem('quote_show_home') !== '0',
      showFocus: localStorage.getItem('quote_show_focus') !== '0'
    };
    if (!FOCUS_QUOTE_TAGS.some((t) => t.id === this.settings.tags)) this.settings.tags = 'All';
    this.loadDaily();
    this.bindSettings();
    this.applyVisibility();
    this.render();
    // Swap Home / Focus quote when the mode changes
    new MutationObserver(() => { this.applyVisibility(); this.render(); })
      .observe(document.body, { attributes: true, attributeFilter: ['data-view'] });
    // Pick new quotes at midnight, like Flocus
    setInterval(() => { if (this.shouldRefresh()) { this.loadDaily(); this.render(true); } }, 60000);
  }

  random(tag) {
    const list = tag && tag !== 'All' ? FOCUS_QUOTES.filter((q) => q.t === tag) : FOCUS_QUOTES;
    return list[Math.floor(Math.random() * list.length)];
  }

  shouldRefresh() {
    let next = parseInt(localStorage.getItem('quote_next') || '0', 10);
    const boundary = new Date(); boundary.setHours(boundary.getHours() < 12 ? 12 : 24, 0, 0, 0);
    if (next > boundary.getTime()) { next = boundary.getTime(); localStorage.setItem('quote_next', String(next)); }
    return !next || next <= Date.now();
  }

  loadDaily() {
    let home = null; let focus = null;
    try { home = JSON.parse(localStorage.getItem('quote_current')); focus = JSON.parse(localStorage.getItem('quote_current_focus')); } catch (e) {}
    if (this.shouldRefresh() || !home || !focus || !FOCUS_QUOTES.some((q) => q.c === home.c)) {
      const next = new Date();
      next.setHours(next.getHours() < 12 ? 12 : 24, 0, 0, 0);
      localStorage.setItem('quote_next', String(next.getTime()));
      home = this.random(this.settings.tags);
      focus = this.random('Motivational');
      localStorage.setItem('quote_current', JSON.stringify(home));
      localStorage.setItem('quote_current_focus', JSON.stringify(focus));
    }
    this.home = home; this.focus = focus;
  }

  current() {
    return document.body.dataset.view === 'focus' ? this.focus : this.home;
  }

  html(q) {
    if (!q) return '';
    const text = q.c;
    const i = text.lastIndexOf(' ');
    const safe = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const content = i > 0 ? safe(text.slice(0, i)) + '&nbsp;' + safe(text.slice(i + 1)) : safe(text);
    return '<div class="content">' + content + '</div>';
  }

  render(fade) {
    if (!this.el) return;
    const markup = this.html(this.current());
    if (!fade) { this.el.innerHTML = markup; this.el.classList.add('show'); return; }
    this.el.classList.remove('show');
    setTimeout(() => { this.el.innerHTML = markup; this.el.classList.add('show'); }, 250);
  }

  applyVisibility() {
    if (!this.el) return;
    const view = document.body.dataset.view;
    const hidden = (view === 'home' && !this.settings.showHome) || (view === 'focus' && !this.settings.showFocus);
    this.el.style.visibility = hidden ? 'hidden' : '';
  }

  bindSettings() {
    const select = document.getElementById('quote-tags');
    if (select) {
      select.innerHTML = FOCUS_QUOTE_TAGS.map((t) => `<option value="${t.id}">${t.name}</option>`).join('');
      select.value = this.settings.tags;
      select.addEventListener('change', () => {
        this.settings.tags = select.value;
        localStorage.setItem('quote_tags', select.value);
        this.home = this.random(select.value);
        localStorage.setItem('quote_current', JSON.stringify(this.home));
        if (document.body.dataset.view !== 'focus') this.render(true);
      });
    }
    const bindSwitch = (id, key, prop) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.checked = this.settings[prop];
      el.addEventListener('change', () => {
        this.settings[prop] = el.checked;
        localStorage.setItem(key, el.checked ? '1' : '0');
        this.applyVisibility();
      });
    };
    bindSwitch('quote-show-focus', 'quote_show_focus', 'showFocus');
    bindSwitch('quote-show-home', 'quote_show_home', 'showHome');
  }
}
