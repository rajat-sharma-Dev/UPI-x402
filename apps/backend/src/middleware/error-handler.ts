/**
 * Global Error Handler Middleware
 */

import { Request, Response, NextFunction } from 'express';
import { logger } from '../config/logger';

export class AppError extends Error {
  constructor(
    public statusCode: number,
    public message: string,
    public isOperational: boolean = true
  ) {
    super(message);
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export const errorHandler = (
  err: Error | AppError,
  req: Request,
  res: Response,
  _next: NextFunction
) => {
  if (err instanceof AppError) {
    logger.error('Application error', {
      statusCode: err.statusCode,
      message: err.message,
      path: req.path,
      method: req.method,
    });
    
    return res.status(err.statusCode).json({
      error: err.message,
      path: req.path,
    });
  }
  
  // Unexpected errors
  logger.error('Unexpected error', {
    error: err,
    stack: err.stack,
    path: req.path,
    method: req.method,
  });
  
  return res.status(500).json({
    error: 'Internal server error',
    path: req.path,
  });
};
