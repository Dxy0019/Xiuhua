package com.controller;

import com.utils.R;
import java.util.logging.Logger;
import javax.servlet.http.HttpServletResponse;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

/** Preserve the application's code/msg envelope; never expose SQL, headers or input values. */
@RestControllerAdvice
public class ApiErrors {
    private static final Logger LOG=Logger.getLogger(ApiErrors.class.getName());

    @ExceptionHandler({HttpMessageNotReadableException.class, MissingServletRequestParameterException.class,
            MethodArgumentTypeMismatchException.class, MaxUploadSizeExceededException.class})
    public R invalid(HttpServletResponse response) {
        response.setStatus(400);
        return R.error(400,"请求格式不正确 / Неверный формат запроса");
    }

    @ExceptionHandler(Exception.class)
    public R unexpected(Exception failure,HttpServletResponse response) throws Exception {
        if (response.isCommitted() || failure instanceof org.springframework.web.HttpRequestMethodNotSupportedException
                || failure instanceof org.springframework.web.HttpMediaTypeNotSupportedException)
            throw failure;
        LOG.warning("request id="+response.getHeader("X-Request-Id")+" error="+failure.getClass().getSimpleName());
        response.setStatus(500);
        return R.error(500,"暂时无法处理 / Не удалось обработать запрос");
    }
}
