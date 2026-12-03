import React, { forwardRef, useEffect, useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Tab, TabPanel, TabProps, Tabs, useTabs } from 'js/shared-styles/tabs';
import { lastModifiedTimestamp, assayTypes, organCol, hubmapID } from 'js/shared-styles/tables/columns';
import EntityTable from 'js/shared-styles/tables/EntitiesTable/EntityTable';
import { Dataset, EventInfo } from 'js/components/types';
import Typography from '@mui/material/Typography';
import Stack from '@mui/material/Stack';
import Skeleton from '@mui/material/Skeleton';
import SCFindLink from 'js/shared-styles/Links/SCFindLink';
import HelperPanel from 'js/shared-styles/HelperPanel';
import { useInView } from 'react-intersection-observer';
import OrganIcon from 'js/shared-styles/icons/OrganIcon';
import { capitalize } from '@mui/material/utils';
import Box from '@mui/material/Box';
import { decimal, percent } from 'js/helpers/number-format';
import Divider from '@mui/material/Divider';
import useSCFindIDAdapter from 'js/api/scfind/useSCFindIDAdapter';
import { useDeduplicatedResults, useSCFindCellTypeResults, useTableTrackingProps } from './hooks';
import { makeScFindModalityLabel, useCellVariableNames } from '../MolecularDataQueryForm/hooks';
import { SCFindCellTypesChart } from '../CellsCharts/CellTypesChart';
import DatasetListHeader from '../MolecularDataQueryForm/DatasetListHeader';
import CellTypeDistributionChart from '../CellTypeDistributionChart/CellTypeDistributionChart';
import { useResultsProvider } from '../MolecularDataQueryForm/ResultsProvider';
import DatasetsOverview from '../DatasetsOverview';
import { SCFindQueryResultsListProps } from './types';
import { targetCellCountColumn, totalCellCountColumn } from './columns';
import useSCFindResultsStatisticsStore from './store';
import useIndexedDatasets from 'js/api/scfind/useIndexedDatasets';
import SelectableTableProvider from 'js/shared-styles/tables/SelectableTableProvider';
import { CellTypeCategory } from './types';
import { useSCFindModality } from './SCFindModalityContext';
import SCFindErrorAlert from './SCFindQueryErrorAlert';

interface DatasetListExtraProps {
  /** Renders the "N selected" + actions header row above the table when provided. */
  numSelected?: number;
  headerActions?: React.ReactNode;
}

export function SCFindCellTypeQueryDatasetList({
  datasetIds,
  countsMap,
  numSelected,
  headerActions,
}: SCFindQueryResultsListProps & DatasetListExtraProps) {
  const ids = useSCFindIDAdapter(datasetIds.map(({ hubmap_id }) => hubmap_id));
  const modality = useSCFindModality();

  const { data } = useIndexedDatasets(modality);

  const allCountsMap = data?.countsMap;

  const columns = useMemo(() => {
    return [
      hubmapID,
      organCol,
      assayTypes,
      targetCellCountColumn(countsMap, allCountsMap),
      totalCellCountColumn(allCountsMap),
      lastModifiedTimestamp,
    ];
  }, [countsMap, allCountsMap]);

  return (
    <EntityTable<Dataset>
      maxHeight={800}
      minHeight={800}
      isSelectable
      numSelected={numSelected}
      headerActions={headerActions}
      columns={columns}
      query={{
        query: {
          bool: {
            must: {
              ids: {
                values: ids,
              },
            },
          },
        },
        size: 10000,
        _source: [
          'hubmap_id',
          'origin_samples_unique_mapped_organs',
          'mapped_status',
          'mapped_data_types',
          'mapped_data_access_level',
          'uuid',
          'last_modified_timestamp',
          'entity_type',
        ],
      }}
      expandedContent={SCFindCellTypesChart}
      estimatedExpandedRowHeight={665 /* Chart = 600, padding = 64, divider = 1 */}
      reverseExpandIndicator
      initialSortState={{ columnId: 'target_cell_count', direction: 'desc' }}
      {...useTableTrackingProps()}
    />
  );
}

interface HelperPanelProps {
  shouldDisplay: boolean;
  currentTissue: string;
}

function ResultsHelperPanel({ shouldDisplay, currentTissue }: HelperPanelProps) {
  const { datasetStats, cellTypeStats } = useSCFindResultsStatisticsStore(
    useShallow((state) => ({
      datasetStats: state.datasetStats,
      cellTypeStats: state.cellTypeStats,
    })),
  );
  const cellTypes = useCellVariableNames();
  const modality = useSCFindModality();
  const modalityLabel = makeScFindModalityLabel(modality);

  return (
    <HelperPanel shouldDisplay={shouldDisplay} sx={{ minWidth: shouldDisplay ? 192 : 0 }}>
      <HelperPanel.Header sx={{ gap: 1 }}>
        <OrganIcon organName={currentTissue} />
        {currentTissue && capitalize(currentTissue)}
      </HelperPanel.Header>
      <HelperPanel.BodyItem label="Cell Type Distribution">
        <div>
          This chart shows the distribution of cell types across {currentTissue} for the selected tissue. These results
          are derived from {modalityLabel} datasets that were indexed by the <SCFindLink />.
        </div>
        {/* For some reason, `py: 1` leads to the divider being vertically misaligned; pt:1 and mb: 1 are a workaround */}
        <Divider sx={{ pt: 1, mb: 1 }} />
        <div>
          Targeted cell types are highlighted in the chart, and are a total of {decimal.format(cellTypeStats.targeted)}{' '}
          out of {decimal.format(cellTypeStats.total)} indexed {currentTissue} cells, making up{' '}
          {percent.format(cellTypeStats.targeted / cellTypeStats.total)} of the total cell count.
        </div>
      </HelperPanel.BodyItem>
      <HelperPanel.BodyItem label="Datasets Overview">
        This table provides more details about the {decimal.format(datasetStats.datasets.matched)} matched{' '}
        {currentTissue} datasets containing any of the {decimal.format(cellTypes.length)} requested cell types, and
        their demographics relative to the {decimal.format(datasetStats.datasets.indexed)} datasets indexed in scFind
        and {decimal.format(datasetStats.datasets.total)} total HuBMAP datasets.
      </HelperPanel.BodyItem>
    </HelperPanel>
  );
}

function OrganCellTypeDistributionCharts({ trackingInfo }: { trackingInfo?: EventInfo }) {
  const { openTabIndex, handleTabChange } = useTabs();
  const cellTypes = useCellVariableNames();
  const modality = useSCFindModality();
  const modalityLabel = makeScFindModalityLabel(modality);
  const tissues = useMemo(() => {
    const uniqueTissues = new Set<string>();
    cellTypes.forEach((cellType) => {
      const tissue = cellType.split('.')[0];
      uniqueTissues.add(tissue);
    });
    return Array.from(uniqueTissues);
  }, [cellTypes]);

  const { datasets } = useSCFindCellTypeResults(cellTypes);

  const datasetsByTissue = useMemo(() => {
    const tissueMap: Record<string, string[]> = {};
    tissues.forEach((tissue) => {
      tissueMap[tissue] = [];
    });

    Object.entries(datasets).forEach(([cellType, datasetList]) => {
      const tissue = cellType.split('.')[0];
      if (tissueMap[tissue]) {
        tissueMap[tissue].push(...datasetList.map((dataset) => dataset.hubmap_id));
      }
    });

    return tissueMap;
  }, [datasets, tissues]);

  const allDatasets = useMemo(() => {
    const datasetSet = new Set<string>();
    Object.values(datasetsByTissue).forEach((datasetList) => {
      datasetList.forEach((datasetId) => datasetSet.add(datasetId));
    });
    return Array.from(datasetSet);
  }, [datasetsByTissue]);

  const [displayHelper, setDisplayHelper] = React.useState(false);

  const currentTissue = tissues[openTabIndex] || tissues[0];

  const { ref: intersectionRef } = useInView({
    threshold: 0.1,
    initialInView: false,
    onChange: (inView) => {
      setDisplayHelper(inView);
    },
  });

  return (
    <div ref={intersectionRef}>
      <Tabs onChange={handleTabChange} value={openTabIndex}>
        {tissues.map((tissue, idx) => (
          <Tab
            key={tissue}
            label={
              <Stack
                direction="row"
                sx={{
                  alignItems: 'center',
                  gap: 1,
                }}
              >
                <Box
                  sx={{
                    flexShrink: 0,
                  }}
                >
                  <OrganIcon organName={tissue} />
                </Box>
                <Box component="span" sx={{ textTransform: 'capitalize' }}>
                  {tissue}
                </Box>
              </Stack>
            }
            index={idx}
            iconPosition="start"
          />
        ))}
      </Tabs>
      {tissues.map((tissue, idx) => (
        <TabPanel key={tissue} value={openTabIndex} index={idx}>
          <CellTypeDistributionChart tissue={tissue} cellTypes={cellTypes} />
        </TabPanel>
      ))}
      <DatasetsOverview
        datasets={allDatasets}
        trackingInfo={trackingInfo}
        tableDescription={
          <>
            This table summarizes the number of matched datasets and the proportions relative to scFind-indexed datasets
            and total HuBMAP datasets.
          </>
        }
      >
        These results are derived from {modalityLabel} datasets that were indexed by the <SCFindLink />. Not all HuBMAP
        datasets are currently compatible with this method due to data modalities or the availability of cell
        annotations.
      </DatasetsOverview>
      <ResultsHelperPanel shouldDisplay={displayHelper} currentTissue={currentTissue} />
    </div>
  );
}

interface CellTypeCategoryTabProps extends TabProps {
  cellTypeCategory: CellTypeCategory;
  datasetCount: number;
}

const CellTypeCategoryTabWithRef = forwardRef(function CellTypeCategoryTab(
  { cellTypeCategory, datasetCount, ...rest }: CellTypeCategoryTabProps,
  ref: React.ForwardedRef<HTMLDivElement>,
) {
  const { formattedLabel, label, icon } = cellTypeCategory;

  return (
    <Tab
      ref={ref}
      label={
        <Stack
          direction="row"
          sx={{
            alignItems: 'center',
            gap: 1,
          }}
        >
          <Box
            sx={{
              flexShrink: 0,
            }}
          >
            {icon}
          </Box>
          <Box component="span" sx={{ textTransform: 'capitalize' }}>
            {formattedLabel ?? label} ({datasetCount})
          </Box>
        </Stack>
      }
      {...rest}
    />
  );
});

function DatasetListSection() {
  const cellTypes = useCellVariableNames();
  const { datasets, cellTypeCategories, isLoading, error, countsMaps } = useSCFindCellTypeResults(cellTypes);
  const { openTabIndex, handleTabChange } = useTabs();

  if (isLoading) {
    return <Skeleton variant="rectangular" width="100%" height={800} />;
  }

  if (error) {
    return <SCFindErrorAlert error={error} />;
  }

  if (!datasets) {
    return <div>No datasets found</div>;
  }

  return (
    // Keyed by the active tab so the provider remounts — and the dataset selection resets — when
    // switching between cell-type result tabs (selection is scoped to one tab's results).
    <SelectableTableProvider key={openTabIndex} tableLabel="Cell Type Query - scFind Results">
      <div>
        <DatasetListHeader />
        <Tabs
          variant={cellTypeCategories.length >= 5 ? 'scrollable' : 'fullWidth'}
          onChange={handleTabChange}
          value={openTabIndex}
        >
          {cellTypeCategories.map((cellTypeCategory, idx) => (
            <CellTypeCategoryTabWithRef
              cellTypeCategory={cellTypeCategory}
              index={idx}
              datasetCount={datasets[cellTypeCategory.label]?.length ?? 0}
              key={cellTypeCategory.label}
            />
          ))}
        </Tabs>
        {cellTypeCategories.map((cellType, idx) => (
          <TabPanel key={cellType.label} value={openTabIndex} index={idx} sx={{ mt: 0, height: 800 }}>
            <SCFindCellTypeQueryDatasetList
              key={cellType.label}
              countsMap={countsMaps[cellType.label]}
              datasetIds={datasets[cellType.label] ?? []}
            />
          </TabPanel>
        ))}
      </div>
    </SelectableTableProvider>
  );
}

interface SCFindCellTypeQueryResultsLoaderProps {
  trackingInfo?: EventInfo;
}

function SCFindCellTypeQueryResultsLoader({ trackingInfo }: SCFindCellTypeQueryResultsLoaderProps) {
  const cellTypes = useCellVariableNames();

  const { datasets, isLoading, error } = useSCFindCellTypeResults(cellTypes);
  const { setResults } = useResultsProvider();

  const deduplicatedResults = useDeduplicatedResults(datasets);

  // update the total dataset counter for the results display
  useEffect(() => {
    setResults(deduplicatedResults.length, isLoading, error);
  }, [deduplicatedResults.length, isLoading, error, setResults]);

  if (isLoading) {
    return <Skeleton variant="rectangular" width="100%" height={800} />;
  }

  if (error) {
    return <SCFindErrorAlert error={error} />;
  }

  if (!datasets) {
    return <div>No datasets found</div>;
  }

  return (
    <Stack
      spacing={1}
      sx={{
        py: 2,
      }}
    >
      <Typography variant="subtitle1">Cell Type Distribution Across Organs</Typography>
      <OrganCellTypeDistributionCharts trackingInfo={trackingInfo} />
      <DatasetListSection />
    </Stack>
  );
}

export default SCFindCellTypeQueryResultsLoader;
