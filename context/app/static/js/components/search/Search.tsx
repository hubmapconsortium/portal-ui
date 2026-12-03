import React, { useEffect, useMemo, useState } from 'react';
import { AggregationsTermsAggregateBase, AggregationsSingleMetricAggregateBase } from 'js/typings/elasticsearch';
import { produce } from 'immer';
import { styled } from '@mui/material/styles';
import Stack from '@mui/material/Stack';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import SvgIcon, { SvgIconProps } from '@mui/material/SvgIcon';
import LZString from 'lz-string';
import merge from 'deepmerge';
import history from 'history/browser';
import { isLegacyCompressedURL, parseReadableParams } from './searchParams';

import { useAppContext } from 'js/components/Contexts';
import BulkDownloadSuccessAlert from 'js/components/bulkDownload/BulkDownloadSuccessAlert';
import { WorkspaceSearchDialogs } from 'js/components/workspaces/WorkspacesDropdownMenu';
import { SavedListsSuccessAlert } from 'js/components/savedLists/SavedListsAlerts';
import SelectableTableProvider from 'js/shared-styles/tables/SelectableTableProvider';
import { entityIconMap } from 'js/shared-styles/icons/entityIconMap';
import { Alert } from 'js/shared-styles/alerts';
import useIndexedDatasets from 'js/api/scfind/useIndexedDatasets';
import useFindDatasetForGenes from 'js/api/scfind/useFindDatasetForGenes';
import useFindDatasetForCellTypes from 'js/api/scfind/useFindDatasetForCellTypes';
import useDataProduct from 'js/api/dataProducts/useDataProduct';
import { ListsIcon } from 'js/shared-styles/icons';
import {
  SearchStoreProvider,
  useSearchStore,
  SearchStoreState,
  FACETS,
  SearchURLState,
  FiltersType,
  FacetsType,
  isTermFilter,
  isRangeFilter,
  isHierarchicalFilter,
  parseURLState,
  Facet,
  isDateFilter,
  isExistsFilter,
  isBooleanGroupFilter,
} from './store';
import Results from './Results';
import Facets from './Facets/Facets';
import { MAX_RESULT_WINDOW, useScrollSearchHits } from './useScrollSearchHits';
import { Entity } from '../types';
import { DefaultSearchViewSwitch } from './SearchViewSwitch';
import SearchNote from './SearchNote';
import { SCFindParams } from '../organ/utils';
import { GROUP_COUNT_AGG, isDevSearch, isFileSearch, SearchTypeProps } from './utils';
import useFacetAggregations from './useFacetAggregations';
import SaySeeAlert from './SaySeeAlert';
import SearchModeTabs from './SearchModeTabs';
import SaySeePanel from './SaySeePanel';
import { useSearchMode } from './useSearchMode';
import Paper from '@mui/material/Paper';

interface OuterBucket {
  doc_count: number;
  sum_other_doc_count?: number;
}
export interface InnerBucket extends OuterBucket {
  key: string;
  key_as_string?: string;
}

export type HierarchicalBucket = InnerBucket & Partial<Record<string, AggregationsTermsAggregateBase<InnerBucket>>>;

type Aggregations = Record<
  string,
  OuterBucket &
    Record<string, AggregationsTermsAggregateBase<HierarchicalBucket> | AggregationsSingleMetricAggregateBase>
>;

/** Reads the distinct-group count emitted by `buildQuery`'s `GROUP_COUNT_AGG`. */
function getGroupCount(aggregations?: Aggregations): number | undefined {
  const outer = aggregations?.[GROUP_COUNT_AGG];
  const inner = outer?.[GROUP_COUNT_AGG] as AggregationsSingleMetricAggregateBase | undefined;
  return typeof inner?.value === 'number' ? inner.value : undefined;
}

export function useSearch() {
  const {
    endpoint,
    swrConfig = {},
    filters,
    facets,
    search,
    size,
    searchFields,
    sourceFields,
    sortField,
    defaultQuery,
    defaultQueryWithAncestorFilter,
    latestRevisionFilter,
    includeSupersededEntities,
    uniqueSortField,
    filterMode,
    collapse,
    mappingIndex,
    facetsEndpoint,
    hubmapIdField,
    uuidField,
    filenameFilter,
    filenameField,
  }: SearchStoreState = useSearchStore();

  const hits = useScrollSearchHits<Partial<Entity>, Aggregations>({
    endpoint,
    swrConfig,
    filters,
    facets,
    search,
    size,
    searchFields,
    sourceFields,
    sortField,
    defaultQuery,
    defaultQueryWithAncestorFilter,
    latestRevisionFilter,
    includeSupersededEntities,
    uniqueSortField,
    filterMode,
    collapse,
    mappingIndex,
    facetsEndpoint,
    hubmapIdField,
    uuidField,
    filenameFilter,
    filenameField,
  });

  // Only fetches when `facetsEndpoint` is set; otherwise aggregations ride along with the hits.
  const separateFacets = useFacetAggregations<Aggregations>();

  if (!facetsEndpoint) {
    return hits;
  }

  // Under `collapse`, `hits.total` counts matching *documents* (files), not the groups
  // (datasets) that become rows -- so paging would never recognise the end of the results.
  // The group count comes from a cardinality aggregation the search config asks for.
  const groupCount = collapse ? getGroupCount(separateFacets.aggregations) : undefined;
  const totalHitsCount = groupCount ?? hits.totalHitsCount;

  return {
    ...hits,
    aggregations: separateFacets.aggregations,
    totalHitsCount,
    // `searchHits.length` counts collapsed groups, so compare against the group count. While
    // the count is still loading, don't claim the end has been reached.
    isReachingEnd:
      hits.searchHits.length === 0 ||
      (totalHitsCount !== undefined && hits.searchHits.length >= totalHitsCount) ||
      // Collapsed searches page with `from`, which cannot reach past the result window.
      hits.searchHits.length >= MAX_RESULT_WINDOW,
    isLoading: hits.isLoading || separateFacets.isLoading,
  };
}

export type FacetGroups = Record<string, Facet[]>;

function buildFacets({ facetGroups }: { facetGroups: FacetGroups }) {
  const allFacets = Object.values(facetGroups).flat();

  return allFacets.reduce<{ filters: FiltersType; facets: FacetsType }>(
    (acc, curr) => {
      return produce(acc, (draft) => {
        if (curr.type === FACETS.term) {
          draft.filters[curr.field] = { values: new Set([]), type: curr.type };
          draft.facets[curr.field] = { ...curr };
        }

        if (curr.type === FACETS.hierarchical) {
          draft.filters[curr.field] = { values: {}, type: curr.type };
          draft.facets[curr.field] = curr;
        }

        if (curr.type === FACETS.range || curr.type === FACETS.date) {
          draft.filters[curr.field] = { values: { min: undefined, max: undefined }, type: curr.type };
          draft.facets[curr.field] = curr;
        }

        if (curr.type === FACETS.exists) {
          draft.filters[curr.field] = { values: curr.default, type: curr.type };
          draft.facets[curr.field] = curr;
        }

        if (curr.type === FACETS.booleanGroup) {
          draft.filters[curr.field] = { values: new Set([]), type: curr.type };
          draft.facets[curr.field] = curr;
        }

        return draft;
      });
    },
    { filters: {}, facets: {} },
  );
}

type SearchConfig = Pick<
  SearchStoreState,
  | 'searchFields'
  | 'sourceFields'
  | 'endpoint'
  | 'swrConfig'
  | 'sortField'
  | 'size'
  | 'type'
  | 'defaultQuery'
  | 'defaultQueryWithAncestorFilter'
  | 'latestRevisionFilter'
  | 'analyticsCategory'
  | 'uniqueSortField'
  | 'filterMode'
  | 'collapse'
  | 'mappingIndex'
  | 'facetsEndpoint'
  | 'hubmapIdField'
  | 'uuidField'
  | 'filenameField'
> & {
  facets: FacetGroups;
};

function buildInitialSearchState({ facets, sourceFields, swrConfig = {}, ...rest }: SearchConfig) {
  return {
    search: '',
    filenameFilter: '',
    includeSupersededEntities: false,
    ...buildFacets({ facetGroups: facets }),
    swrConfig,
    sourceFields,
    view: Object.keys(sourceFields)[0],
    ...rest,
  };
}

const EntityIcon = styled(SvgIcon)<SvgIconProps>({
  fontSize: '2.5rem',
});

function Header({ type }: SearchTypeProps) {
  const [text, icon] = useMemo(() => {
    if (isDevSearch(type)) {
      return [type, ListsIcon];
    }
    // The files search is a prototype; the same marker appears in the tab title and the nav drawer.
    return [isFileSearch(type) ? `${type}s (BETA)` : `${type}s`, entityIconMap[type as keyof typeof entityIconMap]];
  }, [type]);

  return (
    <Stack
      direction="row"
      spacing={1}
      sx={{
        alignItems: 'center',
      }}
    >
      <EntityIcon component={icon} color="primary" />
      <Typography component="h1" variant="h2" data-testid="search-header">
        {text}
      </Typography>
    </Stack>
  );
}

function TileViewBar() {
  const view = useSearchStore((state) => state.view);
  if (view !== 'tile') return null;
  return (
    <Stack
      direction="row"
      sx={{
        justifyContent: 'flex-end',
      }}
    >
      <DefaultSearchViewSwitch />
    </Stack>
  );
}

function Body({ facetGroups, withPaper }: { facetGroups: FacetGroups; withPaper?: boolean }) {
  return withPaper ? (
    <Paper component={Stack} direction="row" spacing={2} sx={{ p: 2 }}>
      <Facets facetGroups={facetGroups} />
      <Box
        sx={{
          flexGrow: 1,
        }}
      >
        <Results />
      </Box>
    </Paper>
  ) : (
    <Stack direction="row" spacing={2}>
      <Facets facetGroups={facetGroups} />
      <Box
        sx={{
          flexGrow: 1,
        }}
      >
        <Results />
      </Box>
    </Stack>
  );
}

function SCFindAlert() {
  const { scFindParams } = useSearchStore();

  if (!scFindParams) {
    return null;
  }

  const modalityLabel = scFindParams.allModalities
    ? ' (all modalities)'
    : scFindParams.modality === 'ATAC'
      ? ' (ATAC)'
      : ' (RNA)';

  if (scFindParams.scFindOnly) {
    return <Alert severity="info">Displaying all entities indexed in scFind{modalityLabel}.</Alert>;
  }

  if (scFindParams.genes) {
    return (
      <Alert severity="info">
        Displaying scFind{modalityLabel} datasets for genes: {scFindParams.genes.join(', ')}.
      </Alert>
    );
  }

  if (scFindParams.cellTypes) {
    return (
      <Alert severity="info">
        Displaying scFind{modalityLabel} datasets for cell types: {scFindParams.cellTypes.join(', ')}.
      </Alert>
    );
  }

  return null;
}

function DataProductAlert() {
  const dataProductID = useSearchStore((state) => state.dataProductID);
  // Reuses the SWR cache populated while resolving the data product's datasets, so no extra request is made.
  const { dataProduct } = useDataProduct(dataProductID);

  if (!dataProductID) {
    return null;
  }

  const mapName = dataProduct
    ? `the ${dataProduct.tissue.tissuetype} ${dataProduct.assay.assayName} integrated map`
    : 'the selected integrated map';

  return <Alert severity="info">Displaying datasets included in {mapName}.</Alert>;
}

const MemoizedSearch = React.memo(function Search({
  type,
  facetGroups,
}: SearchTypeProps & { facetGroups: FacetGroups }) {
  const [mode] = useSearchMode();
  const { enableSaySeeMode } = useAppContext();
  // Say & See reads the entity index and returns entities; the files search reads a different index
  // and returns files, so its panel would answer a question the page did not ask.
  const saySeeEnabled = enableSaySeeMode && !isFileSearch(type);
  const effectiveMode = saySeeEnabled ? mode : 'filter';
  return (
    <Stack
      spacing={2}
      sx={{
        mb: 4,
      }}
    >
      {saySeeEnabled && <SaySeeAlert />}
      <SavedListsSuccessAlert />
      <BulkDownloadSuccessAlert />
      <SCFindAlert />
      <DataProductAlert />
      <Header type={type} />
      <Stack
        direction="column"
        spacing={1}
        sx={{
          mb: 2,
        }}
      >
        <SearchNote />
        <div>
          {saySeeEnabled && <SearchModeTabs />}
          {effectiveMode === 'filter' && (
            <>
              <TileViewBar />
              <Body facetGroups={facetGroups} withPaper={saySeeEnabled} />
            </>
          )}
          {effectiveMode === 'say-see' && <SaySeePanel />}
        </div>
      </Stack>
    </Stack>
  );
});

const mergeFilters = (filterState: FiltersType, filterURLState: FiltersType<string[]>) => {
  const mergedFilters = Object.entries({ ...filterURLState, ...filterState }).reduce<FiltersType>((acc, [k, v]) => {
    return produce(acc, (draft) => {
      const URLStateFilter = filterURLState?.[k];

      if (isTermFilter<string[] | Set<string>>(v)) {
        const urlStateValues = URLStateFilter && isTermFilter<string[]>(URLStateFilter) ? URLStateFilter.values : [];
        draft[k] = { ...v, values: new Set([...v.values, ...urlStateValues]) };
      }

      if (isHierarchicalFilter<string[] | Set<string>>(v)) {
        const urlStateValues =
          URLStateFilter && isHierarchicalFilter<string[]>(URLStateFilter) ? URLStateFilter.values : {};
        draft[k] = {
          ...v,
          values: Object.fromEntries(
            Object.entries(urlStateValues).map(([parentValue, childValues]) => [
              parentValue,
              new Set([...childValues, ...urlStateValues[parentValue]]),
            ]),
          ),
        };
      }

      if (isRangeFilter<string[] | Set<string>>(v)) {
        draft[k] = {
          ...v,
          values: URLStateFilter && isRangeFilter<string[]>(URLStateFilter) ? URLStateFilter?.values : v.values,
        };
      }

      if (isDateFilter<string[] | Set<string>>(v)) {
        draft[k] = {
          ...v,
          values:
            URLStateFilter && isDateFilter<string[] | Set<string>>(URLStateFilter) ? URLStateFilter?.values : v.values,
        };
      }

      if (isExistsFilter<string[] | Set<string>>(v)) {
        draft[k] = {
          ...v,
          values:
            URLStateFilter && isExistsFilter<string[] | Set<string>>(URLStateFilter)
              ? URLStateFilter?.values
              : v.values,
        };
      }

      if (isBooleanGroupFilter<string[] | Set<string>>(v)) {
        const urlStateValues =
          URLStateFilter && isBooleanGroupFilter<string[]>(URLStateFilter) ? URLStateFilter.values : [];
        draft[k] = { ...v, values: new Set([...v.values, ...urlStateValues]) };
      }

      return draft;
    });
  }, {});
  return mergedFilters;
};

const options = {
  customMerge: (key: string) => {
    if (key === 'filters') {
      return mergeFilters;
    }
    return undefined;
  },
};

function useInitialURLState() {
  const [hasLoadedURLState, setHasLoadedURLState] = useState(false);
  const [initialUrlState, setInitialUrlState] = useState<Partial<SearchURLState>>({ filters: {} });

  // scFind hooks are conditionally enabled based on URL parameters
  const [scFindParams, setScFindParams] = useState<SCFindParams | null>(null);

  // Data product lookup is conditionally enabled based on URL parameters
  const [dataProductID, setDataProductID] = useState<string | null>(null);

  const shouldCallIndexedDatasets = Boolean(scFindParams?.scFindOnly);
  const shouldCallGeneDatasets = Boolean(scFindParams?.genes?.length);
  const shouldCallCellTypeDatasets = Boolean(scFindParams?.cellTypes?.length);
  const isAllModalities = Boolean(scFindParams?.allModalities);

  const indexedDatasets = useIndexedDatasets(scFindParams?.modality);
  const geneDatasets = useFindDatasetForGenes({
    geneList: shouldCallGeneDatasets ? (scFindParams?.genes ?? []) : [],
    modality: scFindParams?.modality,
  });
  // When allModalities is set, also fetch ATAC gene datasets to union with the default (RNA) results
  const atacGeneDatasets = useFindDatasetForGenes({
    geneList: shouldCallGeneDatasets && isAllModalities ? (scFindParams?.genes ?? []) : [],
    modality: 'ATAC',
  });
  const cellTypeDatasets = useFindDatasetForCellTypes({
    cellTypes: shouldCallCellTypeDatasets ? (scFindParams?.cellTypes ?? []) : [],
    modality: scFindParams?.modality,
  });
  // When allModalities is set, also fetch ATAC cell type datasets to union with the default (RNA) results
  const atacCellTypeDatasets = useFindDatasetForCellTypes({
    cellTypes: shouldCallCellTypeDatasets && isAllModalities ? (scFindParams?.cellTypes ?? []) : [],
    modality: 'ATAC',
  });
  const { datasetUUIDs: dataProductDatasetUUIDs, isLoading: isLoadingDataProduct } = useDataProduct(
    dataProductID ?? undefined,
  );

  useEffect(() => {
    const locationSearch = history?.location?.search ?? '';
    let searchParams: Partial<SearchURLState>;

    if (!locationSearch) {
      searchParams = {};
    } else if (isLegacyCompressedURL(locationSearch)) {
      // Old format: entire query string is a single LZString-compressed blob
      searchParams = parseURLState(LZString.decompressFromEncodedURIComponent(locationSearch.slice(1)));
    } else {
      // New format: named readable params + optional compressed q param
      searchParams = parseReadableParams(locationSearch);
    }

    let isDoneLoading = true;

    if (Object.keys(searchParams).length) {
      // Check if scFind parameters exist in the parsed state
      const parsedScFindParams = searchParams.scFindParams;
      if (parsedScFindParams) {
        isDoneLoading = false;
        // eslint-disable-next-line react-hooks/set-state-in-effect -- Effect syncs state on external change; derivation isn't a clean substitute.
        setScFindParams({
          scFindOnly: parsedScFindParams.scFindOnly,
          genes: parsedScFindParams.genes,
          cellTypes: parsedScFindParams.cellTypes,
          modality: parsedScFindParams.modality,
          allModalities: parsedScFindParams.allModalities,
        });
      }

      // Check if a data product ID exists in the parsed state; its datasets are resolved below.
      if (searchParams.dataProductID) {
        isDoneLoading = false;
        setDataProductID(searchParams.dataProductID);
      }

      setInitialUrlState({ filters: {}, ...searchParams });
    }
    setHasLoadedURLState(isDoneLoading);
  }, []);

  // Effect to update the initial URL state with UUID filters based on scFind results
  useEffect(() => {
    if (!scFindParams) {
      return;
    }

    let datasetUUIDs: string[] = [];
    let isDataReady = false;

    if (scFindParams.scFindOnly && shouldCallIndexedDatasets) {
      if (indexedDatasets.data) {
        datasetUUIDs = indexedDatasets.data.datasets;
        isDataReady = true;
      }
    } else if (scFindParams.genes && shouldCallGeneDatasets) {
      if (isAllModalities) {
        // Combine RNA + ATAC results when allModalities is set
        if (geneDatasets.data && atacGeneDatasets.data) {
          const rnaDatasets = Object.values(geneDatasets.data.findDatasets).flat();
          const atacDatasets = Object.values(atacGeneDatasets.data.findDatasets).flat();
          datasetUUIDs = [...new Set([...rnaDatasets, ...atacDatasets])];
          isDataReady = true;
        }
      } else if (geneDatasets.data) {
        // Extract datasets from gene search results
        const allDatasets = Object.values(geneDatasets.data.findDatasets).flat();
        datasetUUIDs = [...new Set(allDatasets)]; // Remove duplicates
        isDataReady = true;
      }
    } else if (scFindParams.cellTypes && shouldCallCellTypeDatasets) {
      if (isAllModalities) {
        // Combine RNA + ATAC results when allModalities is set
        if (cellTypeDatasets.data && atacCellTypeDatasets.data) {
          const rnaDatasets = cellTypeDatasets.data.flatMap((response) => response?.datasets ?? []);
          const atacDatasets = atacCellTypeDatasets.data.flatMap((response) => response?.datasets ?? []);
          datasetUUIDs = [...new Set([...rnaDatasets, ...atacDatasets])];
          isDataReady = true;
        }
      } else if (cellTypeDatasets.data) {
        // Extract datasets from cell type search results
        const allDatasets = cellTypeDatasets.data.flatMap((response) => response?.datasets ?? []);
        datasetUUIDs = [...new Set(allDatasets)]; // Remove duplicates
        isDataReady = true;
      }
    } else {
      // No scFind params that require data fetching
      isDataReady = true;
    }

    if (isDataReady) {
      if (datasetUUIDs.length > 0) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- Effect syncs state on external change; derivation isn't a clean substitute.
        setInitialUrlState((prevState) => ({
          ...prevState,
          filters: {
            ...prevState.filters,
            uuid: {
              type: FACETS.term,
              values: datasetUUIDs,
            },
          },
        }));
      }
      setHasLoadedURLState(true);
    }
  }, [
    scFindParams,
    indexedDatasets.data,
    geneDatasets.data,
    atacGeneDatasets.data,
    cellTypeDatasets.data,
    atacCellTypeDatasets.data,
    shouldCallIndexedDatasets,
    shouldCallGeneDatasets,
    shouldCallCellTypeDatasets,
    isAllModalities,
  ]);

  // Effect to update the initial URL state with UUID filters resolved from a data product
  useEffect(() => {
    if (!dataProductID || isLoadingDataProduct) {
      return;
    }

    if (dataProductDatasetUUIDs.length > 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- Effect syncs state on external change; derivation isn't a clean substitute.
      setInitialUrlState((prevState) => ({
        ...prevState,
        filters: {
          ...prevState.filters,
          uuid: {
            type: FACETS.term,
            values: dataProductDatasetUUIDs,
          },
        },
      }));
    }
    setHasLoadedURLState(true);
  }, [dataProductID, dataProductDatasetUUIDs, isLoadingDataProduct]);

  return { initialUrlState, hasLoadedURLState };
}

function SearchWrapper({
  config,
}: {
  config: Omit<SearchConfig, 'endpoint' | 'analyticsCategory'> & Partial<Pick<SearchConfig, 'endpoint'>>;
}) {
  const { elasticsearchEndpoint } = useAppContext();
  const { type, facets } = config;

  const { search, filenameFilter, sortField, filters, includeSupersededEntities, ...rest } = buildInitialSearchState({
    ...config,
    // Configs targeting another index (e.g. files) supply their own endpoint.
    endpoint: config.endpoint ?? elasticsearchEndpoint,
    analyticsCategory: `${type}s Search Page Interactions`,
  });

  const { initialUrlState, hasLoadedURLState } = useInitialURLState();

  if (!hasLoadedURLState) {
    return null;
  }

  const initialState = {
    ...merge({ search, filenameFilter, sortField, filters, includeSupersededEntities }, initialUrlState, options),
    ...rest,
    initialFilters: filters,
  };

  return (
    <SelectableTableProvider tableLabel={type}>
      <SearchStoreProvider initialState={initialState}>
        <MemoizedSearch type={type} facetGroups={facets} />
        <WorkspaceSearchDialogs />
      </SearchStoreProvider>
    </SelectableTableProvider>
  );
}

export default SearchWrapper;
