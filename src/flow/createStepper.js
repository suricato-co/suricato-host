const createStepper = ({ logger, total }) => {
  let index = 0

  let startedAt = Date.now()

  const finishPrevious = () => {
    if (index > 0) {
      logger.debug(`  done in ${((Date.now() - startedAt) / 1000).toFixed(1)}s`)
    }
  }

  const nextStep = (message) => {
    finishPrevious()

    index += 1

    startedAt = Date.now()

    logger.step(index, total, message)
  }

  return { finish: finishPrevious, nextStep }
}

export { createStepper }
