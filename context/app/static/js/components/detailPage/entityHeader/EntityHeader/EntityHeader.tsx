import React, { useCallback, useEffect, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { animated } from '@react-spring/web';
import Box from '@mui/material/Box';
import { ThemeProvider, useTheme } from '@mui/material/styles';

import useEntityStore, { SummaryViewsType } from 'js/stores/useEntityStore';
import { useIsLargeDesktop } from 'js/hooks/media-queries';
import { useFlaskDataContext } from 'js/components/Contexts';
import { useVisualizationStore, type VisualizationStore } from 'js/stores/useVisualizationStore';
import lightTheme, { darkTheme } from 'js/theme/theme';
import { StyledPaper } from './style';
import EntityHeaderContent from '../EntityHeaderContent';
import { useStartViewChangeSpring, expandedHeights } from './hooks';
import DatasetRelationships from '../../DatasetRelationships';
import SummaryBody from '../../summary/SummaryBody';

const AnimatedPaper = animated(StyledPaper);

const visualizationSelector = (state: VisualizationStore) => ({
  vizIsFullscreen: Boolean(state.fullscreenVizId),
  vizTheme: state.vizTheme,
});

function Header() {
  const { springs, view, setView, summaryHeight, setSummaryHeight } = useEntityStore();
  const startViewChangeSpring = useStartViewChangeSpring();
  const isLargeDesktop = useIsLargeDesktop();
  const { vizIsFullscreen, vizTheme } = useVisualizationStore(useShallow(visualizationSelector));
  const siteTheme = useTheme();

  const { entity } = useFlaskDataContext();
  const uuid = entity?.uuid;

  const summaryBodyRef = useRef<HTMLDivElement | null>(null);

  const handleViewChange = useCallback(
    (v: SummaryViewsType) => {
      setView(v);

      // Delay height ref calculation to allow DOM to fully render
      setTimeout(() => {
        if (summaryBodyRef.current) {
          const newHeight = summaryBodyRef.current.offsetHeight;
          setSummaryHeight(newHeight);
        }
      }, 0);
    },
    [setView, setSummaryHeight],
  );

  useEffect(() => {
    if (summaryHeight !== 0) {
      startViewChangeSpring(view);
    }
  }, [summaryHeight, view, startViewChangeSpring]);

  useEffect(() => {
    if (vizIsFullscreen) {
      handleViewChange('narrow');
    }
  }, [vizIsFullscreen, handleViewChange]);

  // Switch to narrow view if screen size changes from large desktop to smaller
  // Restore previous view when screen size changes back to large desktop
  const previousViewRef = useRef(view);
  const wasLargeDesktopRef = useRef(isLargeDesktop);
  useEffect(() => {
    if (!isLargeDesktop && wasLargeDesktopRef.current) {
      previousViewRef.current = view;
      handleViewChange('narrow');
      // Else if is required to prevent infinite loop/maintain functionality
    } else if (isLargeDesktop && !wasLargeDesktopRef.current) {
      handleViewChange(previousViewRef.current);
    }
    wasLargeDesktopRef.current = isLargeDesktop;
  }, [isLargeDesktop, handleViewChange, view]);

  const [springValues] = springs;

  if (springValues[0] === undefined) {
    return null;
  }

  // The header only sits flush with the visualization in fullscreen, so only match its theme there.
  const vizHeaderTheme = vizTheme === 'dark' ? darkTheme : lightTheme;
  return (
    <ThemeProvider theme={vizIsFullscreen ? vizHeaderTheme : siteTheme}>
      <AnimatedPaper elevation={4} data-testid="entity-header" sx={{ overflow: 'hidden' }} style={springValues[0]}>
        <Box>
          <EntityHeaderContent setView={handleViewChange} view={view} />
          {isLargeDesktop && (
            <Box
              ref={summaryBodyRef}
              sx={{
                height: expandedHeights[view],
                width: '100%',
                p: 2,
              }}
            >
              {view === 'diagram' && uuid && <DatasetRelationships uuid={uuid} processing="raw" showHeader={false} />}
              {view === 'summary' && <SummaryBody direction="row" spacing={2} component={Box} isEntityHeader />}
            </Box>
          )}
        </Box>
      </AnimatedPaper>
    </ThemeProvider>
  );
}

export default Header;
