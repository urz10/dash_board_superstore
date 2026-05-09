from flask import Flask, render_template, jsonify, request
from config import Config
from models import (db, OrderDetail, Order, Product, Subcategory,
                    Category, Location)
from sqlalchemy import func, case

app = Flask(__name__)
app.config.from_object(Config)
db.init_app(app)


# ─── helpers ────────────────────────────────────────────────────────────────

def base_query(region=None, category=None, subcategory=None,
               discount_min=None, discount_max=None):
    """Base joined query with optional filters applied."""
    q = (db.session.query(OrderDetail)
         .join(OrderDetail.product)
         .join(Product.subcategory)
         .join(Subcategory.category)
         .join(OrderDetail.order)
         .join(Order.location))

    if region:
        q = q.filter(Location.region == region)
    if category:
        q = q.filter(Category.category_name == category)
    if subcategory:
        q = q.filter(Subcategory.subcategory_name == subcategory)
    if discount_min is not None:
        q = q.filter(OrderDetail.discount >= discount_min)
    if discount_max is not None:
        q = q.filter(OrderDetail.discount <= discount_max)
    return q


def get_filters():
    region       = request.args.get('region') or None
    category     = request.args.get('category') or None
    subcategory  = request.args.get('subcategory') or None
    try:
        d_min = float(request.args.get('discount_min', 0))
    except (TypeError, ValueError):
        d_min = 0.0
    try:
        d_max = float(request.args.get('discount_max', 1))
    except (TypeError, ValueError):
        d_max = 1.0
    return region, category, subcategory, d_min, d_max


# ─── main page ──────────────────────────────────────────────────────────────

@app.route('/')
def index():
    return render_template('index.html')


# ─── selector data ──────────────────────────────────────────────────────────

@app.route('/api/filters')
def api_filters():
    regions = [r[0] for r in db.session.query(Location.region)
               .distinct().order_by(Location.region).all() if r[0]]
    categories = [r[0] for r in db.session.query(Category.category_name)
                  .distinct().order_by(Category.category_name).all()]
    subcategories = [r[0] for r in db.session.query(Subcategory.subcategory_name)
                     .distinct().order_by(Subcategory.subcategory_name).all()]
    return jsonify({
        'regions': regions,
        'categories': categories,
        'subcategories': subcategories
    })


# ─── KPIs ───────────────────────────────────────────────────────────────────

@app.route('/api/kpis')
def api_kpis():
    region, category, subcategory, d_min, d_max = get_filters()
    q = base_query(region, category, subcategory, d_min, d_max)

    total_profit   = q.with_entities(func.sum(OrderDetail.profit)).scalar() or 0
    total_loss     = q.with_entities(
        func.sum(case((OrderDetail.profit < 0, OrderDetail.profit), else_=0))
    ).scalar() or 0
    loss_products  = q.filter(OrderDetail.profit < 0)\
                      .with_entities(func.count(func.distinct(OrderDetail.product_pk)))\
                      .scalar() or 0
    avg_discount   = q.with_entities(func.avg(OrderDetail.discount)).scalar() or 0

    return jsonify({
        'total_profit':  round(float(total_profit), 2),
        'total_loss':    round(float(total_loss), 2),
        'loss_products': int(loss_products),
        'avg_discount':  round(float(avg_discount) * 100, 2)
    })


# ─── Chart 1 – Ganancia por categoría ───────────────────────────────────────

@app.route('/api/chart/profit_by_category')
def api_profit_by_category():
    region, category, subcategory, d_min, d_max = get_filters()
    q = (base_query(region, category, subcategory, d_min, d_max)
         .with_entities(
             Category.category_name,
             func.sum(OrderDetail.profit).label('profit')
         )
         .group_by(Category.category_name)
         .order_by(func.sum(OrderDetail.profit).desc()))

    data = [{'category': r.category_name, 'profit': round(float(r.profit), 2)}
            for r in q.all()]
    return jsonify(data)


# ─── Chart 2 – Pérdidas por región ──────────────────────────────────────────

@app.route('/api/chart/loss_by_region')
def api_loss_by_region():
    region, category, subcategory, d_min, d_max = get_filters()
    q = (base_query(region, category, subcategory, d_min, d_max)
         .filter(OrderDetail.profit < 0)
         .with_entities(
             Location.region,
             func.sum(OrderDetail.profit).label('loss')
         )
         .group_by(Location.region)
         .order_by(func.sum(OrderDetail.profit)))

    data = [{'region': r.region, 'loss': round(float(r.loss), 2)}
            for r in q.all()]
    return jsonify(data)


# ─── Chart 3 – Descuento promedio por subcategoría ──────────────────────────

@app.route('/api/chart/discount_by_subcategory')
def api_discount_by_subcategory():
    region, category, subcategory, d_min, d_max = get_filters()
    q = (base_query(region, category, subcategory, d_min, d_max)
         .with_entities(
             Subcategory.subcategory_name,
             func.avg(OrderDetail.discount).label('avg_discount')
         )
         .group_by(Subcategory.subcategory_name)
         .order_by(func.avg(OrderDetail.discount).desc()))

    data = [{'subcategory': r.subcategory_name,
             'avg_discount': round(float(r.avg_discount) * 100, 2)}
            for r in q.all()]
    return jsonify(data)


# ─── Chart 4 – Productos con mayor pérdida ──────────────────────────────────

@app.route('/api/chart/top_loss_products')
def api_top_loss_products():
    region, category, subcategory, d_min, d_max = get_filters()
    q = (base_query(region, category, subcategory, d_min, d_max)
         .filter(OrderDetail.profit < 0)
         .with_entities(
             Product.product_name,
             func.sum(OrderDetail.profit).label('total_loss')
         )
         .group_by(Product.product_name)
         .order_by(func.sum(OrderDetail.profit))
         .limit(10))

    data = [{'product': r.product_name[:40] + ('…' if len(r.product_name) > 40 else ''),
             'loss': round(float(r.total_loss), 2)}
            for r in q.all()]
    return jsonify(data)


# ─── Tabla DataTables – productos con pérdida ────────────────────────────────

@app.route('/api/table/loss_products')
def api_table_loss_products():
    region, category, subcategory, d_min, d_max = get_filters()
    q = (base_query(region, category, subcategory, d_min, d_max)
         .filter(OrderDetail.profit < 0)
         .with_entities(
             Product.product_name,
             Category.category_name,
             Subcategory.subcategory_name,
             Location.region,
             func.sum(OrderDetail.sales).label('sales'),
             func.avg(OrderDetail.discount).label('discount'),
             func.sum(OrderDetail.profit).label('profit')
         )
         .group_by(
             Product.product_name, Category.category_name,
             Subcategory.subcategory_name, Location.region
         )
         .order_by(func.sum(OrderDetail.profit)))

    rows = []
    for r in q.all():
        rows.append({
            'product':     r.product_name,
            'category':    r.category_name,
            'subcategory': r.subcategory_name,
            'region':      r.region,
            'sales':       round(float(r.sales), 2),
            'discount':    round(float(r.discount) * 100, 2),
            'profit':      round(float(r.profit), 2)
        })
    return jsonify({'data': rows})


if __name__ == '__main__':
    app.run(debug=True)