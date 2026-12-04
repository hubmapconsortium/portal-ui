import React from 'react';
import Skeleton from '@mui/material/Skeleton';
import Grid from '@mui/material/Grid';
import { vitessceFixedHeight } from '../style';
import { getArrayRange } from 'js/helpers/functions';

function VisualizationSkeleton() {
  return (
    <Grid
      container
      spacing={1}
      sx={{
        height: vitessceFixedHeight,
        mt: 1,
        width: '100%',
      }}
    >
      {/* Top half - 4 squares */}
      <Grid
        size={{
          xs: 12,
        }}
        container
        spacing={1}
        sx={{
          height: '50%',
        }}
      >
        {getArrayRange(4).map((i) => (
          <Grid
            key={`square-${i}`}
            size={{
              xs: 6,
              sm: 3,
            }}
          >
            <Skeleton variant="rectangular" width="100%" height="100%" />
          </Grid>
        ))}
      </Grid>
      {/* Bottom half - 2 rectangles */}
      <Grid
        size={{
          xs: 12,
        }}
        container
        spacing={1}
        sx={{
          height: '50%',
        }}
      >
        {getArrayRange(2).map((i) => (
          <Grid
            key={`rect-${i}`}
            size={{
              xs: 12,
              sm: 6,
            }}
          >
            <Skeleton variant="rectangular" width="100%" height="100%" />
          </Grid>
        ))}
      </Grid>
    </Grid>
  );
}

export default VisualizationSkeleton;
