import React, { createContext as createReactContext, use, useMemo } from 'react';

import BarChart from 'js/shared-styles/charts/BarChart';
import ChartLoader from 'js/shared-styles/charts/ChartLoader';
import { TooltipData } from 'js/shared-styles/charts/types';
import { createContext, useRequiredContext } from 'js/helpers/context';
import useCellTypeCountForDataset from 'js/api/scfind/useCellTypeCountForDataset';
import { Dataset } from 'js/components/types';
import { useOptionalSCFindModality } from '../SCFindResults/SCFindModalityContext';
import Alert from '@mui/material/Alert';
import Typography from '@mui/material/Typography';
import { decimal, percent } from 'js/helpers/number-format';
import InfoTextTooltip from 'js/shared-styles/tooltips/InfoTextTooltip';
import { extractLabel } from '../utils';
import { useCellVariableNames, useIsQueryType } from '../MolecularDataQueryForm/hooks';
import Stack from '@mui/material/Stack';
import { scaleOrdinal } from '@visx/scale';
import { useTheme } from '@mui/material/styles';
import ChartWrapper from 'js/shared-styles/charts/ChartWrapper';
import { extractCellTypeInfo } from 'js/api/scfind/utils';
const TotalCellsContext = createContext<number>('Total Cells');
const useTotalCells = () => useRequiredContext(TotalCellsContext);
// The chart renders the tooltip component itself, so its gene associations come through context.
const CellTypeGeneAssociationsContext = createReactContext<CellTypeGeneAssociation[]>([]);

function CellTypesChartTooltip({ tooltipData }: { tooltipData: TooltipData<{ value: number }> }) {
  const totalCells = useTotalCells();

  if (!tooltipData.bar) {
    return tooltipData.key;
  }
  const cellType = tooltipData.key;
  const count = tooltipData.bar.data.value;
  return (
    <>
      {cellType} ({decimal.format(count)} cells, {percent.format(count / totalCells)})
    </>
  );
}

function GeneTooltipContent({ tooltipData }: { tooltipData: TooltipData<{ value: number }> }) {
  const totalCells = useTotalCells();
  const cellTypeGeneAssociations = use(CellTypeGeneAssociationsContext);

  if (!tooltipData.bar) {
    return tooltipData.key;
  }

  const cellType = tooltipData.key;
  const count = tooltipData.bar.data.value;

  // Find gene associations for this cell type
  const geneAssociation = cellTypeGeneAssociations.find((association) => association.cellType === cellType);

  return (
    <>
      <Typography
        variant="body2"
        sx={{
          fontWeight: 'bold',
        }}
      >
        {cellType}
      </Typography>
      <Typography variant="body2">
        {decimal.format(count)} cells ({percent.format(count / totalCells)})
      </Typography>
      {geneAssociation && geneAssociation.genes.length > 0 && (
        <>
          <Typography variant="body2" sx={{ mt: 1, fontWeight: 'medium' }} component="p">
            Associated genes:{' '}
            <Typography
              variant="body2"
              component="span"
              sx={{
                color: 'text.secondary',
              }}
            >
              {geneAssociation.genes.join(', ')}
            </Typography>
          </Typography>
        </>
      )}
    </>
  );
}

type CellTypeCounts = Record<string, { value: number }>;

// Enhanced interface to support gene-specific highlighting
interface GeneHighlightInfo {
  gene: string;
  color: string;
  cellTypes: string[];
}

interface CellTypeGeneAssociation {
  cellType: string;
  genes: string[];
  colors: string[];
}

interface GeneResultsAdditionalProps {
  geneHighlights?: GeneHighlightInfo[];
  cellTypeGeneAssociations?: CellTypeGeneAssociation[];
}

interface CellTypesChartProps extends GeneResultsAdditionalProps {
  totalCells: number;
  cellTypeCounts: CellTypeCounts;
  isLoading: boolean;
  cellNames: string[];
  title?: React.ReactNode;
}

const margin = {
  top: 20,
  right: 20,
  bottom: 300,
  left: 80,
} as const;

function CellTypesChart({
  totalCells,
  cellTypeCounts,
  isLoading,
  cellNames,
  title,
  geneHighlights = [],
  cellTypeGeneAssociations = [],
}: CellTypesChartProps) {
  const isGeneQuery = geneHighlights.length > 0;
  // Get all highlighted cell types
  const highlightedCellTypes = useMemo(() => {
    if (isGeneQuery) {
      return geneHighlights.flatMap(({ cellTypes }) => cellTypes);
    }
    return cellNames.map((name) => extractCellTypeInfo(name).name).filter(Boolean);
  }, [geneHighlights, cellNames, isGeneQuery]);

  const theme = useTheme();

  const [showLegend, legendScale] = useMemo(() => {
    if (geneHighlights.length === 0) {
      return [false, undefined];
    }
    if (geneHighlights.length === 1) {
      return [
        true,
        scaleOrdinal<string, string>({
          domain: ['Unmatched', geneHighlights[0].gene],
          range: [theme.palette.graphs.unmatched, theme.palette.graphs.matched],
        }),
      ];
    }
    const domain = ['Unmatched', ...geneHighlights.map(({ gene }) => gene), 'Multiple'];
    const range = [theme.palette.graphs.unmatched, ...geneHighlights.map(({ color }) => color), 'placeholder'];

    return [
      true,
      scaleOrdinal<string, string>({
        domain,
        range,
      }),
    ];
  }, [geneHighlights, theme.palette.graphs]);

  // Show gene associations in the tooltip if available
  const TooltipComponent = cellTypeGeneAssociations.length > 0 ? GeneTooltipContent : CellTypesChartTooltip;

  return (
    <ChartWrapper
      sx={{
        p: 2,
        width: '100%',
      }}
      margin={margin}
      colorScale={legendScale}
      dropdown={
        showLegend && (
          <InfoTextTooltip tooltipTitle="These cell types are associated with specific gene signatures.">
            <Typography variant="subtitle2" gutterBottom>
              Gene-Associated Cell&nbsp;Types
            </Typography>
          </InfoTextTooltip>
        )
      }
      chartTitle={title}
      fullWidthGraph={!showLegend}
    >
      <TotalCellsContext value={totalCells}>
        <CellTypeGeneAssociationsContext value={cellTypeGeneAssociations}>
          <ChartLoader isLoading={isLoading}>
            <Stack
              direction="row"
              spacing={1}
              sx={{
                alignItems: 'center',
                height: '600px',
                pl: 2,
              }}
            >
              <BarChart
                data={cellTypeCounts}
                highlightedKeys={highlightedCellTypes}
                yAxisLabel="Count"
                xAxisLabel="Cell Type"
                margin={margin}
                TooltipContent={TooltipComponent}
                multiGeneAssociations={cellTypeGeneAssociations}
              />
            </Stack>
          </ChartLoader>
        </CellTypeGeneAssociationsContext>
      </TotalCellsContext>
    </ChartWrapper>
  );
}

interface SCFindCellTypesChartProps extends Dataset, GeneResultsAdditionalProps {}

export function SCFindCellTypesChart({
  uuid,
  hyperQueryLoading,
  geneHighlights = [],
  cellTypeGeneAssociations = [],
}: SCFindCellTypesChartProps) {
  const cellVariableNames = useCellVariableNames();
  const modality = useOptionalSCFindModality();
  const { data, isLoading, error } = useCellTypeCountForDataset({ dataset: uuid, modality });
  const isCellTypesQuery = useIsQueryType('cell-type');
  const cellNames = useMemo(() => {
    if (isCellTypesQuery) {
      return cellVariableNames.map((cellTypeName) => extractLabel(cellTypeName)).filter(Boolean);
    }
    return [];
  }, [cellVariableNames, isCellTypesQuery]);

  const [cellTypeCounts, totalCells] = useMemo(() => {
    if (!data) {
      return [{}, 0];
    }
    const counts = data.cellTypeCounts.reduce((acc: CellTypeCounts, result) => {
      const label = result.index.split('.')[1];
      if (!label) {
        return acc;
      }
      acc[label] = {
        value: result.count,
      };
      return acc;
    }, {});
    const total = data.cellTypeCounts.reduce((acc, result) => acc + result.count, 0);
    return [counts, total] as const;
  }, [data]);

  if (error) {
    return <Alert severity="error">Failed to load cell type distribution data.</Alert>;
  }

  return (
    <CellTypesChart
      title={
        <InfoTextTooltip tooltipTitle="Plot showing the distribution of cell types in the dataset, with any cell types of interest emphasized.">
          Cell Type Distribution Plot
        </InfoTextTooltip>
      }
      totalCells={totalCells}
      cellTypeCounts={cellTypeCounts}
      isLoading={isLoading || Boolean(hyperQueryLoading)}
      cellNames={cellNames}
      geneHighlights={geneHighlights}
      cellTypeGeneAssociations={cellTypeGeneAssociations}
    />
  );
}

export default CellTypesChart;
