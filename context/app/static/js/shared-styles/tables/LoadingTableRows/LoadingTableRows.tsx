import React from 'react';
import TableRow from '@mui/material/TableRow';
import TableCell from '@mui/material/TableCell';
import Skeleton from '@mui/material/Skeleton';

import { getArrayRange } from 'js/helpers/functions';

function LoadingTableRows({ numberOfRows, numberOfCols }: { numberOfRows: number; numberOfCols: number }) {
  return (
    <>
      {getArrayRange(numberOfRows).map((rowIndex) => (
        <TableRow key={`loading-table-row-${rowIndex}`}>
          {getArrayRange(numberOfCols).map((colIndex) => (
            <TableCell key={`loading-table-row-${colIndex}`}>
              <Skeleton />
            </TableCell>
          ))}
        </TableRow>
      ))}
    </>
  );
}

export default LoadingTableRows;
