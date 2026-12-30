import { IRAB_OPTIONS, NAHW_GUIDE_SECTIONS, POS_OPTIONS, RELATION_PRESETS } from '../data/grammarTaxonomy';

interface GrammarGuideViewProps {
  onReturnToWorkspace: () => void;
}

export function GrammarGuideView({ onReturnToWorkspace }: GrammarGuideViewProps) {
  return (
    <main className="mx-auto max-w-[1100px] px-4 py-8 sm:px-6">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[#dde4e8] pb-5 dark:border-[#1f2c34]">
        <div className="max-w-2xl">
          <h1 className="text-2xl font-bold tracking-tight text-[#11191f] dark:text-[#eef3f6]">
            Classical Quranic Tarkeeb Reference
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-[#5b6e7c] dark:text-[#849aa8]">
            Essential Nahw (syntax) and I&apos;rab foundations in Arabic with concise English explanations for dissecting verses step by step.
          </p>
        </div>

        <button
          type="button"
          onClick={onReturnToWorkspace}
          className="rounded-lg border border-[#cfd9df] bg-[#ffffff] px-3.5 py-2 text-xs font-medium text-[#1e2d37] transition-colors hover:bg-[#edf2f4] dark:border-[#253640] dark:bg-[#11191f] dark:text-[#d5e1e8] dark:hover:bg-[#19252d] whitespace-nowrap cursor-pointer"
        >
          Back to Workspace
        </button>
      </div>

      {/* Part of Speech & Case Overview */}
      <section className="mb-10 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div>
          <h2 className="mb-3 text-base font-semibold text-[#11191f] dark:text-[#eef3f6]">
            Three Word Types <span className="font-arabic-ui font-normal opacity-75">· أقسام الكلمة</span>
          </h2>
          <div className="space-y-2.5">
            {POS_OPTIONS.map((pos) => (
              <div
                key={pos.id}
                className="rounded-xl border border-[#dde4e8] bg-[#ffffff] p-4 dark:border-[#1f2c34] dark:bg-[#11191f]"
              >
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#11191f] dark:text-[#eef3f6]">
                    {pos.english}
                  </span>
                  <span className="font-arabic-ui text-xl font-semibold text-[#0f766e] dark:text-[#2dd4bf]">
                    {pos.arabic}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#5b6e7c] dark:text-[#889eab]">
                  {pos.description}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h2 className="mb-3 text-base font-semibold text-[#11191f] dark:text-[#eef3f6]">
            Grammatical Cases <span className="font-arabic-ui font-normal opacity-75">· حالات الإعراب</span>
          </h2>
          <div className="space-y-2">
            {IRAB_OPTIONS.map((irab) => (
              <div
                key={irab.id}
                className="flex items-start justify-between gap-4 rounded-xl border border-[#dde4e8] bg-[#ffffff] px-4 py-3 dark:border-[#1f2c34] dark:bg-[#11191f]"
              >
                <div>
                  <div className="text-xs font-semibold text-[#11191f] dark:text-[#eef3f6]">
                    {irab.english}{' '}
                    <span className="font-normal text-[#607482] dark:text-[#7e95a3]">
                      · {irab.defaultSign}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#5b6e7c] dark:text-[#889eab]">
                    {irab.summary}
                  </p>
                </div>
                <span className="font-arabic-ui shrink-0 text-lg font-semibold text-[#0f766e] dark:text-[#2dd4bf]">
                  {irab.arabic}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Structured Nahw Sections */}
      <div className="space-y-10">
        {NAHW_GUIDE_SECTIONS.map((section) => (
          <section
            key={section.id}
            className="border-t border-[#dde4e8] pt-7 dark:border-[#1f2c34]"
          >
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-[#11191f] dark:text-[#eef3f6]">
                  {section.titleEnglish}
                </h2>
                <p className="mt-1 text-sm text-[#5b6e7c] dark:text-[#849aa8]">{section.intro}</p>
              </div>
              <span className="font-arabic-ui text-2xl font-semibold text-[#0f766e] dark:text-[#2dd4bf]">
                {section.titleArabic}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {section.items.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-[#dde4e8] bg-[#ffffff] p-4 dark:border-[#1f2c34] dark:bg-[#11191f]"
                >
                  <div className="mb-1.5 flex items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#11191f] dark:text-[#eef3f6]">
                      {item.english}
                    </h3>
                    <span className="font-arabic-ui text-base font-semibold text-[#0f766e] dark:text-[#2dd4bf]">
                      {item.arabic}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#546875] dark:text-[#8ea3b0]">
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          </section>
        ))}

        {/* Arrow Relations Table */}
        <section className="border-t border-[#dde4e8] pt-7 dark:border-[#1f2c34]">
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-lg font-semibold text-[#11191f] dark:text-[#eef3f6]">
              Common Syntax Arrows
            </h2>
            <span className="font-arabic-ui text-2xl font-semibold text-[#0f766e] dark:text-[#2dd4bf]">
              العلاقات النحوية
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {RELATION_PRESETS.map((rel) => (
              <div
                key={rel.id}
                className="rounded-xl border border-[#dde4e8] bg-[#ffffff] p-3.5 dark:border-[#1f2c34] dark:bg-[#11191f]"
              >
                <div className="font-arabic-ui text-right text-base font-semibold text-[#0f766e] dark:text-[#2dd4bf]">
                  {rel.labelArabic}
                </div>
                <div className="mt-1 text-xs font-semibold text-[#11191f] dark:text-[#eef3f6]">
                  {rel.labelEnglish}
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-[#5b6e7c] dark:text-[#889eab]">
                  {rel.description}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
