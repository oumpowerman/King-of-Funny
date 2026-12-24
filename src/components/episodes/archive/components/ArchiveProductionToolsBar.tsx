import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Clapperboard,
  ExternalLink,
  Image as ImageIcon,
  Mic,
  Pencil,
  Plus,
  Wrench,
} from 'lucide-react';
import { useCMS } from '../../../../context/CMSContext';
import { useAuth } from '../../../../context/AuthContext';
import {
  extractSafeHostname,
  PRODUCTION_TOOL_ORDER,
  type ProductionToolKey,
  type ProductionToolLinksMap,
} from '../../../../types/productionTools.types';
import {
  fetchProductionToolLinks,
  mergeWithDefaultToolLinks,
  saveProductionToolLinkToSupabase,
  subscribeProductionToolLinksRealtime,
} from '../../../../services/productionToolLinksService';
import { EditProductionToolLinkModal } from './EditProductionToolLinkModal';

const TOOL_BUTTON_STYLE: Record<
  ProductionToolKey,
  {
    icon: React.ReactNode;
    configuredClass: string;
    emptyClass: string;
  }
> = {
  VOICEOVER: {
    icon: <Mic className="w-3.5 h-3.5 text-sky-600 shrink-0" />,
    configuredClass:
      'bg-sky-50/85 hover:bg-sky-100/85 text-sky-900 border-sky-200/85',
    emptyClass:
      'bg-white/75 hover:bg-sky-50/70 text-slate-600 hover:text-sky-800 border-dashed border-sky-200/90',
  },
  COVER: {
    icon: <ImageIcon className="w-3.5 h-3.5 text-pink-600 shrink-0" />,
    configuredClass:
      'bg-pink-50/80 hover:bg-pink-100/80 text-pink-900 border-pink-200/85',
    emptyClass:
      'bg-white/75 hover:bg-pink-50/65 text-slate-600 hover:text-pink-800 border-dashed border-pink-200/90',
  },
  INTRO: {
    icon: <Clapperboard className="w-3.5 h-3.5 text-emerald-600 shrink-0" />,
    configuredClass:
      'bg-emerald-50/80 hover:bg-emerald-100/80 text-emerald-900 border-emerald-200/85',
    emptyClass:
      'bg-white/75 hover:bg-emerald-50/65 text-slate-600 hover:text-emerald-800 border-dashed border-emerald-200/90',
  },
};

export const ArchiveProductionToolsBar: React.FC = () => {
  const { settings, updateSettings } = useCMS();
  const { studioMember } = useAuth();

  const [links, setLinks] = useState<ProductionToolLinksMap>(() =>
    mergeWithDefaultToolLinks(settings.productionToolLinks)
  );
  const linksRef = useRef(links);
  linksRef.current = links;
  const [needsSqlMigration, setNeedsSqlMigration] = useState(false);
  const [editingToolKey, setEditingToolKey] =
    useState<ProductionToolKey | null>(null);

  const loadFromSupabase = useCallback(async (): Promise<ProductionToolLinksMap> => {
    const res = await fetchProductionToolLinks(settings.productionToolLinks);
    setLinks(res.links);
    setNeedsSqlMigration(res.needsSqlMigration);
    return res.links;
  }, [settings.productionToolLinks]);

  useEffect(() => {
    void loadFromSupabase();
  }, [loadFromSupabase]);

  useEffect(() => {
    const unsubscribe = subscribeProductionToolLinksRealtime(() => {
      void loadFromSupabase();
    });
    return unsubscribe;
  }, [loadFromSupabase]);

  const handleSaveToolLink = useCallback(
    async (params: {
      toolKey: ProductionToolKey;
      url: string | null;
      label: string;
      expectedVersion: number;
    }) => {
      let result;
      try {
        result = await saveProductionToolLinkToSupabase({
          toolKey: params.toolKey,
          url: params.url,
          label: params.label,
          expectedVersion: params.expectedVersion,
          fallbackActorName: studioMember?.displayName || null,
        });
      } catch (err) {
        if (err instanceof Error && err.name === 'ProductionToolSqlOutdatedError') {
          setNeedsSqlMigration(true);
        }
        throw err;
      }

      const nextMap: ProductionToolLinksMap = {
        ...linksRef.current,
        [params.toolKey]: result.record,
      };
      setLinks(nextMap);
      setNeedsSqlMigration(result.needsSqlMigration);

      // Keep cms_system_settings mirrored when dedicated table is pending migration
      if (!result.usingDedicatedTable) {
        updateSettings({
          productionToolLinks: nextMap,
        });
      }
    },
    [studioMember?.displayName, updateSettings]
  );

  const handleContextMenuEdit = (
    e: React.MouseEvent,
    toolKey: ProductionToolKey
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setEditingToolKey(toolKey);
  };

  return (
    <>
      <div className="pt-2 border-t border-indigo-100/75 flex items-center justify-between gap-1.5 sm:gap-2 flex-nowrap overflow-x-auto no-scrollbar sm:overflow-visible">
        <div className="mobile-compact-btn inline-flex items-center gap-1 sm:gap-1.5 text-[11px] font-semibold text-slate-500 shrink-0 whitespace-nowrap">
          <Wrench className="hidden sm:block w-3.5 h-3.5 text-indigo-400 shrink-0" />
          <span className="sm:hidden">ทางลัด:</span>
          <span className="hidden sm:inline">ทางลัดผลิตคลิป</span>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 flex-nowrap shrink-0">
          {PRODUCTION_TOOL_ORDER.map((toolKey) => {
            const item = links[toolKey];
            const style = TOOL_BUTTON_STYLE[toolKey];
            const hostname = extractSafeHostname(item.url);

            if (item.url) {
              return (
                <a
                  key={toolKey}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onContextMenu={(e) => handleContextMenuEdit(e, toolKey)}
                  title={`เปิด ${item.label}${hostname ? ` (${hostname})` : ''} · คลิกขวาเพื่อแก้ไขลิงก์`}
                  className={`mobile-compact-btn inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-0.5 sm:py-1.5 rounded-xl border text-[11px] sm:text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${style.configuredClass}`}
                >
                  <span className="hidden sm:inline-flex shrink-0">{style.icon}</span>
                  <span>{item.label}</span>
                  <ExternalLink className="hidden sm:block w-3 h-3 opacity-55 shrink-0" />
                </a>
              );
            }

            return (
              <button
                key={toolKey}
                type="button"
                onClick={() => setEditingToolKey(toolKey)}
                onContextMenu={(e) => handleContextMenuEdit(e, toolKey)}
                title={`ตั้งค่าลิงก์ ${item.label} (คลิกซ้ายหรือคลิกขวาเพื่อเพิ่มลิงก์)`}
                className={`mobile-compact-btn inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-0.5 sm:py-1.5 rounded-xl border text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${style.emptyClass}`}
              >
                <span className="hidden sm:inline-flex shrink-0">{style.icon}</span>
                <span>{item.label}</span>
                <Plus className="hidden sm:block w-3 h-3 opacity-60 shrink-0" />
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setEditingToolKey('VOICEOVER')}
            aria-label="แก้ไขลิงก์ทางลัดผลิตคลิป"
            title="แก้ไขลิงก์ทั้งหมด (หรือคลิกขวาที่แต่ละปุ่ม)"
            className="p-1 sm:p-1.5 rounded-xl bg-white/80 hover:bg-indigo-50/90 text-slate-500 hover:text-indigo-700 border border-indigo-100/90 transition-colors cursor-pointer shrink-0"
          >
            <Pencil className="w-3 sm:w-3.5 h-3 sm:h-3.5" />
          </button>
        </div>
      </div>

      {editingToolKey && (
        <EditProductionToolLinkModal
          isOpen={editingToolKey !== null}
          initialToolKey={editingToolKey}
          links={links}
          needsSqlMigration={needsSqlMigration}
          onClose={() => setEditingToolKey(null)}
          onSave={handleSaveToolLink}
          onReload={loadFromSupabase}
        />
      )}
    </>
  );
};
