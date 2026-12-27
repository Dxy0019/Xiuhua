package com.entity;

import java.math.BigDecimal;
import com.baomidou.mybatisplus.annotations.TableField;
import com.baomidou.mybatisplus.annotations.TableId;
import com.baomidou.mybatisplus.annotations.TableName;
import java.io.Serializable;
import java.util.Date;
import org.springframework.format.annotation.DateTimeFormat;
import com.fasterxml.jackson.annotation.JsonFormat;
import com.baomidou.mybatisplus.enums.IdType;
/**
 * 菜品信息
 * 数据库通用操作实体类（普通增删改查）
 */
@TableName("dishes")
public class DishEntity implements Serializable {
	private static final long serialVersionUID = 1L;

	/**
	 * 主键id
	 */
	@TableId(type = IdType.AUTO)
	private Long id;
	/**
	 * 信息编号
	 */

	private String xinxibianhao;

	/**
	 * 门店名称
	 */

	private String mendianmingcheng;

	/**
	 * 菜品名称
	 */

	private String xiaochimingcheng;

	/**
	 * 菜品类型
	 */

	private String xiaochileixing;

	@TableField("category_id")
	private Long categoryId;

	public Long getCategoryId() { return categoryId; }
	public void setCategoryId(Long value) { this.categoryId = value; }

	/**
	 * 简介
	 */

	private String jianjie;

	/**
	 * 美食图片
	 */

	private String meishitupian;

	/**
	 * 上架日期
	 */

	@JsonFormat(locale="zh", timezone="GMT+8", pattern="yyyy-MM-dd")
	@DateTimeFormat
	private Date shangjiariqi;

	/**
	 * 赞
	 */

	private Integer thumbsupnum;

	/**
	 * 踩
	 */

	private Integer crazilynum;

	/**
	 * 最近点击时间
	 */

	@JsonFormat(locale="zh", timezone="GMT+8", pattern="yyyy-MM-dd HH:mm:ss")
	@DateTimeFormat
	private Date clicktime;

	/**
	 * 点击次数
	 */

	private Integer clicknum;

	/**
	 * 价格
	 */

	private BigDecimal price;
	private String russianname;
	private String russiancategory;
	private String portiontext;
	private Integer showcaseorder;
	private String showcaseimagekeys;

	public String getRussianname() { return russianname; }
	public void setRussianname(String value) { this.russianname = value; }

	public String getRussiancategory() { return russiancategory; }
	public void setRussiancategory(String value) { this.russiancategory = value; }

	public String getPortiontext() { return portiontext; }
	public void setPortiontext(String value) { this.portiontext = value; }

	public Integer getShowcaseorder() { return showcaseorder; }
	public void setShowcaseorder(Integer value) { this.showcaseorder = value; }

	public String getShowcaseimagekeys() { return showcaseimagekeys; }
	public void setShowcaseimagekeys(String value) { this.showcaseimagekeys = value; }

	@JsonFormat(locale="zh", timezone="GMT+8", pattern="yyyy-MM-dd HH:mm:ss")
	@DateTimeFormat
	private Date addtime;

	public Date getAddtime() {
		return addtime;
	}
	public void setAddtime(Date addtime) {
		this.addtime = addtime;
	}

	public Long getId() {
		return id;
	}

	public void setId(Long id) {
		this.id = id;
	}
	/**
	 * 设置：信息编号
	 */
	public void setXinxibianhao(String xinxibianhao) {
		this.xinxibianhao = xinxibianhao;
	}
	/**
	 * 获取：信息编号
	 */
	public String getXinxibianhao() {
		return xinxibianhao;
	}
	/**
	 * 设置：门店名称
	 */
	public void setMendianmingcheng(String mendianmingcheng) {
		this.mendianmingcheng = mendianmingcheng;
	}
	/**
	 * 获取：门店名称
	 */
	public String getMendianmingcheng() {
		return mendianmingcheng;
	}
	/**
	 * 设置：菜品名称
	 */
	public void setXiaochimingcheng(String xiaochimingcheng) {
		this.xiaochimingcheng = xiaochimingcheng;
	}
	/**
	 * 获取：菜品名称
	 */
	public String getXiaochimingcheng() {
		return xiaochimingcheng;
	}
	/**
	 * 设置：菜品类型
	 */
	public void setXiaochileixing(String xiaochileixing) {
		this.xiaochileixing = xiaochileixing;
	}
	/**
	 * 获取：菜品类型
	 */
	public String getXiaochileixing() {
		return xiaochileixing;
	}
	/**
	 * 设置：简介
	 */
	public void setJianjie(String jianjie) {
		this.jianjie = jianjie;
	}
	/**
	 * 获取：简介
	 */
	public String getJianjie() {
		return jianjie;
	}
	/**
	 * 设置：美食图片
	 */
	public void setMeishitupian(String meishitupian) {
		this.meishitupian = meishitupian;
	}
	/**
	 * 获取：美食图片
	 */
	public String getMeishitupian() {
		return meishitupian;
	}
	/**
	 * 设置：上架日期
	 */
	public void setShangjiariqi(Date shangjiariqi) {
		this.shangjiariqi = shangjiariqi;
	}
	/**
	 * 获取：上架日期
	 */
	public Date getShangjiariqi() {
		return shangjiariqi;
	}
	/**
	 * 设置：赞
	 */
	public void setThumbsupnum(Integer thumbsupnum) {
		this.thumbsupnum = thumbsupnum;
	}
	/**
	 * 获取：赞
	 */
	public Integer getThumbsupnum() {
		return thumbsupnum;
	}
	/**
	 * 设置：踩
	 */
	public void setCrazilynum(Integer crazilynum) {
		this.crazilynum = crazilynum;
	}
	/**
	 * 获取：踩
	 */
	public Integer getCrazilynum() {
		return crazilynum;
	}
	/**
	 * 设置：最近点击时间
	 */
	public void setClicktime(Date clicktime) {
		this.clicktime = clicktime;
	}
	/**
	 * 获取：最近点击时间
	 */
	public Date getClicktime() {
		return clicktime;
	}
	/**
	 * 设置：点击次数
	 */
	public void setClicknum(Integer clicknum) {
		this.clicknum = clicknum;
	}
	/**
	 * 获取：点击次数
	 */
	public Integer getClicknum() {
		return clicknum;
	}
	/**
	 * 设置：价格
	 */
	public void setPrice(BigDecimal price) {
		this.price = price;
	}
	/**
	 * 获取：价格
	 */
	public BigDecimal getPrice() {
		return price;
	}

}
