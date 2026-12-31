import { Response } from "express";

import { IAuthenticatedRequest } from "../../../../shared/types/http";

export interface IAuthController {
  signup(req: IAuthenticatedRequest, res: Response): Promise<Response>;
  login(req: IAuthenticatedRequest, res: Response): Promise<Response>;
  demoLogin(req: IAuthenticatedRequest, res: Response): Promise<Response>;
  logout(req: IAuthenticatedRequest, res: Response): Promise<Response>;
  changePassword(req: IAuthenticatedRequest, res: Response): Promise<Response>;
  me(req: IAuthenticatedRequest, res: Response): Promise<Response>;
}

export interface IMarketController {
  getTickers(req: IAuthenticatedRequest, res: Response): Promise<Response>;
  getOptionChain(req: IAuthenticatedRequest, res: Response): Promise<Response>;
  calculatePayoff(req: IAuthenticatedRequest, res: Response): Promise<Response>;
  setPracticeMode(req: IAuthenticatedRequest, res: Response): Promise<Response>;
  pollNow(req: IAuthenticatedRequest, res: Response): Promise<Response>;
}

export interface ITradingController {
  listStrategies(req: IAuthenticatedRequest, res: Response): Promise<Response>;
  createStrategy(req: IAuthenticatedRequest, res: Response): Promise<Response>;
  tryTestTrade(req: IAuthenticatedRequest, res: Response): Promise<Response>;
  resetStrategy(req: IAuthenticatedRequest, res: Response): Promise<Response>;
  placeOrders(req: IAuthenticatedRequest, res: Response): Promise<Response>;
  cancelOrder(req: IAuthenticatedRequest, res: Response): Promise<Response>;
  listPositions(req: IAuthenticatedRequest, res: Response): Promise<Response>;
  squareOff(req: IAuthenticatedRequest, res: Response): Promise<Response>;
  getTradeLog(req: IAuthenticatedRequest, res: Response): Promise<Response>;
  exportTradeLogCsv(req: IAuthenticatedRequest, res: Response): Promise<Response>;
  getMessages(req: IAuthenticatedRequest, res: Response): Promise<Response>;
  postMessage(req: IAuthenticatedRequest, res: Response): Promise<Response>;
}

export interface IAdminController {
  trackEvent(req: IAuthenticatedRequest, res: Response): Promise<Response>;
  getAdminAnalytics(req: IAuthenticatedRequest, res: Response): Promise<Response>;
}

