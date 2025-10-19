import log from "loglevel";
import type { Logger } from "matrix-js-sdk/lib/logger.js";

/**
 * 创建一个符合 matrix-js-sdk Logger 接口的自定义 logger
 * 
 * @param name - Logger 的名称
 * @param level - 日志级别，可选值: "TRACE" | "DEBUG" | "INFO" | "WARN" | "ERROR" | "SILENT"
 * @returns 符合 matrix-js-sdk Logger 接口的 logger 实例
 */
export const createCustomLogger = (
    name: string,
    level: "TRACE" | "DEBUG" | "INFO" | "WARN" | "ERROR" | "SILENT" = "ERROR"
): Logger => {
    const baseLogger = log.getLogger(name);
    baseLogger.setLevel(level);

    const customLogger: Logger = {
        trace: (...msg: any[]) => baseLogger.trace(...msg),
        debug: (...msg: any[]) => baseLogger.debug(...msg),
        info: (...msg: any[]) => baseLogger.info(...msg),
        warn: (...msg: any[]) => baseLogger.warn(...msg),
        error: (...msg: any[]) => baseLogger.error(...msg),
        getChild: (namespace: string) => createCustomLogger(`${name}:${namespace}`, level),
    };

    return customLogger;
};

/**
 * 默认的 Matrix client logger，只显示错误信息
 */
export const matrixClientLogger = createCustomLogger("matrix-client", "ERROR");
