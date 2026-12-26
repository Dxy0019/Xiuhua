package com.service.impl;

/** Business conflict: roll back the entire operation and return a 409 code. */
public class OrderConflict extends RuntimeException {
    public OrderConflict(String message) { super(message); }
}
