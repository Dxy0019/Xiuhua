package com.entity.dto;

import java.util.List;

/** Checkout payload. Product price and customer identity are NEVER taken from this DTO. */
public class CheckoutRequest {
    private String requestId;
    private String offerVersion;
    private String legalLanguage;
    public String getOfferVersion() { return offerVersion; }
    public void setOfferVersion(String value) { this.offerVersion = value; }
    public String getLegalLanguage() { return legalLanguage; }
    public void setLegalLanguage(String value) { this.legalLanguage = value; }
    private String quoteId;
    public String getQuoteId() { return quoteId; }
    public void setQuoteId(String quoteId) { this.quoteId = quoteId; }
    private String mode;
    private String paymentMode;
    public String getPaymentMode() { return paymentMode; }
    public void setPaymentMode(String paymentMode) { this.paymentMode = paymentMode; }
    private Long addressId;
    private String name;
    private String phone;
    private boolean noIntercom;
    public boolean isNoIntercom() { return noIntercom; }
    public void setNoIntercom(boolean value) { this.noIntercom = value; }
    private List<Line> items;

    public String getRequestId() { return requestId; }
    public void setRequestId(String requestId) { this.requestId = requestId; }
    public String getMode() { return mode; }
    public void setMode(String mode) { this.mode = mode; }
    public Long getAddressId() { return addressId; }
    public void setAddressId(Long addressId) { this.addressId = addressId; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }
    public List<Line> getItems() { return items; }
    public void setItems(List<Line> items) { this.items = items; }

    public static class Line {
        private String tablename;
        private Long goodid;
        private Integer buynumber;
        private Long cartId;
        public String getTablename() { return tablename; }
        public void setTablename(String tablename) { this.tablename = tablename; }
        public Long getGoodid() { return goodid; }
        public void setGoodid(Long goodid) { this.goodid = goodid; }
        public Integer getBuynumber() { return buynumber; }
        public void setBuynumber(Integer buynumber) { this.buynumber = buynumber; }
        public Long getCartId() { return cartId; }
        public void setCartId(Long cartId) { this.cartId = cartId; }
    }
}
